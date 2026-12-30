from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from adminpanel.tokens import AdminRefreshToken
from cart.models import Cart, CartItem
from marketing.models import ApplicableType, Coupon, CouponUsage, CouponUsageStatus, DiscountType, Offer
from product.models import Product, ProductCategory

User = get_user_model()


class MarketingAPITests(APITestCase):
    def setUp(self):
        now = timezone.now()
        self.start = now - timedelta(days=1)
        self.end = now + timedelta(days=7)

        self.admin = User.objects.create_user(
            email='admin-mkt@greenvillage.test',
            password='Password123!',
            full_name='Admin User',
            is_staff=True,
            is_superuser=True,
            role='admin',
        )
        self.admin_token = AdminRefreshToken.for_user(self.admin).access_token
        self.customer = User.objects.create_user(
            email='cust-mkt@greenvillage.test',
            password='Password123!',
            full_name='Customer User',
        )
        self.category = ProductCategory.objects.create(
            name='Organic Vegetables MKT',
            slug='organic-vegetables-mkt',
        )
        self.product = Product.objects.create(
            name='Heirloom Tomato MKT',
            product_category=self.category,
            price=Decimal('100.00'),
            stock_quantity=20,
            unit='kg',
            is_active=True,
        )

    def _add_to_cart(self, user, qty=2):
        cart, _ = Cart.objects.get_or_create(user=user)
        CartItem.objects.create(cart=cart, product=self.product, quantity=qty)

    def test_public_active_offers_returns_only_live(self):
        live = Offer.objects.create(
            name='Live Sale',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('10.00'),
            applicable_type=ApplicableType.ALL_PRODUCTS,
            start_date=self.start,
            end_date=self.end,
            is_active=True,
        )
        Offer.objects.create(
            name='Inactive Sale',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('15.00'),
            applicable_type=ApplicableType.ALL_PRODUCTS,
            start_date=self.start,
            end_date=self.end,
            is_active=False,
        )
        resp = self.client.get('/api/v1/marketing/offers/active/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        names = [o['name'] for o in resp.data]
        self.assertIn(live.name, names)
        self.assertNotIn('Inactive Sale', names)

    def test_admin_endpoints_reject_non_admin(self):
        self.assertEqual(self.client.get('/api/v1/admin/offers/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(self.client.get('/api/v1/admin/offers/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/v1/admin/coupons/').status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_offer_crud(self):
        self.client.force_authenticate(user=self.admin, token=self.admin_token)
        payload = {
            'name': 'Veggie 10%',
            'description': 'Fresh veggie promo',
            'discount_type': 'percentage',
            'discount_value': '10.00',
            'applicable_type': 'categories',
            'category_ids': [str(self.category.id)],
            'minimum_order_amount': '50.00',
            'start_date': self.start.isoformat(),
            'end_date': self.end.isoformat(),
            'is_active': True,
        }
        create_resp = self.client.post('/api/v1/admin/offers/', payload, format='json')
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED, create_resp.data)
        offer_id = create_resp.data['id']
        self.assertEqual(len(create_resp.data['categories_detail']), 1)

        patch_resp = self.client.patch(f'/api/v1/admin/offers/{offer_id}/', {'is_active': False}, format='json')
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(patch_resp.data['is_active'])

        del_resp = self.client.delete(f'/api/v1/admin/offers/{offer_id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_204_NO_CONTENT)

    def test_admin_coupon_crud_and_normalization(self):
        self.client.force_authenticate(user=self.admin, token=self.admin_token)
        payload = {
            'code': '  harvest20  ',
            'description': '20% off first order',
            'discount_type': 'percentage',
            'discount_value': '20.00',
            'minimum_order_amount': '100.00',
            'maximum_discount': '100.00',
            'usage_limit': 10,
            'usage_limit_per_customer': 1,
            'start_date': self.start.isoformat(),
            'end_date': self.end.isoformat(),
            'is_active': True,
            'first_order_only': True,
        }
        resp = self.client.post('/api/v1/admin/coupons/', payload, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.data)
        self.assertEqual(resp.data['code'], 'HARVEST20')

        dup = self.client.post('/api/v1/admin/coupons/', {**payload, 'code': 'HARVEST20'}, format='json')
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_discount_preview_and_checkout_cancel_cycle(self):
        Offer.objects.create(
            name='Store 10%',
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal('10.00'),
            applicable_type=ApplicableType.ALL_PRODUCTS,
            start_date=self.start,
            end_date=self.end,
            is_active=True,
        )
        coupon = Coupon.objects.create(
            code='SAVE50',
            discount_type=DiscountType.FIXED,
            discount_value=Decimal('50.00'),
            minimum_order_amount=Decimal('100.00'),
            usage_limit=5,
            start_date=self.start,
            end_date=self.end,
            is_active=True,
        )
        self._add_to_cart(self.customer, qty=3)  # subtotal = 300.00

        # Unauthenticated preview rejected
        self.assertEqual(
            self.client.post('/api/v1/marketing/preview/', {'coupon_code': 'save50'}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.client.force_authenticate(user=self.customer)
        preview = self.client.post('/api/v1/marketing/preview/', {'coupon_code': 'save50'}, format='json')
        self.assertEqual(preview.status_code, status.HTTP_200_OK, preview.data)
        self.assertEqual(preview.data['subtotal'], '300.00')
        self.assertEqual(preview.data['offer_discount'], '30.00')
        self.assertEqual(preview.data['coupon_discount'], '50.00')
        self.assertEqual(preview.data['discount_amount'], '80.00')
        self.assertEqual(preview.data['discounted_subtotal'], '220.00')
        self.assertEqual(preview.data['coupon_code'], 'SAVE50')

        # Preview does NOT reserve coupon
        coupon.refresh_from_db()
        self.assertEqual(coupon.used_count, 0)

        # COD checkout is rejected now that online payment is mandatory
        cod_resp = self.client.post(
            '/api/v1/orders/checkout/',
            {
                'payment_method': 'cod',
                'recipient_name': 'Ravi Kumar',
                'recipient_phone': '+919876543210',
                'shipping_address': '12 Farm Lane, Kochi',
                'shipping_city': 'Kochi',
                'shipping_pincode': '682001',
            },
            format='json',
        )
        self.assertEqual(cod_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Online checkout with coupon reserves usage and saves snapshots
        with patch('orders.razorpay_client.is_configured', return_value=True):
            checkout_resp = self.client.post(
                '/api/v1/orders/checkout/',
                {
                    'payment_method': 'online',
                    'recipient_name': 'Ravi Kumar',
                    'recipient_phone': '+919876543210',
                    'shipping_address': '12 Farm Lane, Kochi',
                    'shipping_city': 'Kochi',
                    'shipping_pincode': '682001',
                    'coupon_code': 'save50',
                },
                format='json',
            )
        self.assertEqual(checkout_resp.status_code, status.HTTP_201_CREATED, checkout_resp.data)
        order_data = checkout_resp.data['order']
        self.assertEqual(order_data['subtotal'], '300.00')
        self.assertEqual(order_data['offer_discount'], '30.00')
        self.assertEqual(order_data['coupon_discount'], '50.00')
        self.assertEqual(order_data['discount_amount'], '80.00')
        self.assertEqual(order_data['coupon_code'], 'SAVE50')
        self.assertEqual(len(order_data['applied_offers']), 1)

        coupon.refresh_from_db()
        self.assertEqual(coupon.used_count, 1)
        self.assertEqual(CouponUsage.objects.filter(coupon=coupon, status=CouponUsageStatus.RESERVED).count(), 1)

        # Admin cannot delete a coupon with usage history
        self.client.force_authenticate(user=self.admin, token=self.admin_token)
        del_resp = self.client.delete(f'/api/v1/admin/coupons/{coupon.id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Cancelling order releases coupon usage
        self.client.force_authenticate(user=self.customer)
        cancel_resp = self.client.post(f'/api/v1/orders/{order_data["id"]}/cancel/')
        self.assertEqual(cancel_resp.status_code, status.HTTP_200_OK, cancel_resp.data)

        coupon.refresh_from_db()
        self.assertEqual(coupon.used_count, 0)
        usage = CouponUsage.objects.get(coupon=coupon)
        self.assertEqual(usage.status, CouponUsageStatus.RELEASED)
