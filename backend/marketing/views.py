from django.db.models import ProtectedError, Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from adminpanel.permissions import IsAdminPanelUser
from orders.services import calculate_totals

from .discounts import OfferConfigurationError, calculate_cart_discounts, calculate_discounts
from .models import Coupon, CouponUsage, Offer
from .serializers import (AdminCouponSerializer, AdminOfferSerializer,
                          CouponUsageSerializer, DiscountPreviewRequestSerializer,
                          PublicOfferSerializer)


class MarketingPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = 'page_size'
    max_page_size = 50


# ------------------------------------------------------------------ Public / Customer

class PublicActiveOffersView(APIView):
    """Return currently live automatic offers for storefront display."""

    permission_classes = [AllowAny]
    throttle_scope = 'marketing-public'

    def get(self, request):
        now = timezone.now()
        offers = (
            Offer.objects.filter(is_active=True, start_date__lte=now, end_date__gte=now)
            .prefetch_related('offer_products', 'offer_categories')
            .order_by('-created_at')
        )
        return Response(PublicOfferSerializer(offers, many=True).data)


class DiscountPreviewView(APIView):
    """Authoritative server-side discount, shipping, and tax preview.

    Reads only product_id, variant_id, quantity (or the user's saved cart) and an
    optional coupon_code. Never writes to the database or reserves any coupon.
    """

    permission_classes = [IsAuthenticated]
    throttle_scope = 'marketing-preview'

    def post(self, request):
        serializer = DiscountPreviewRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        coupon_code = serializer.validated_data.get('coupon_code') or None
        raw_items = serializer.validated_data.get('items')

        try:
            if raw_items:
                breakdown = calculate_discounts(
                    customer=request.user, items=raw_items, coupon_code=coupon_code,
                )
            else:
                breakdown = calculate_cart_discounts(request.user, coupon_code=coupon_code)
        except OfferConfigurationError:
            return Response(
                {'detail': 'Unable to calculate discounts due to an offer configuration issue.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        totals = calculate_totals(breakdown.subtotal, breakdown.discount_amount)
        payload = breakdown.to_dict()
        payload.update({
            'shipping_fee': str(totals['shipping_fee']),
            'tax_amount': str(totals['tax_amount']),
            'total_amount': str(totals['total_amount']),
        })
        return Response(payload, status=status.HTTP_200_OK)


# ------------------------------------------------------------------ Admin

class AdminOfferViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminPanelUser]
    serializer_class = AdminOfferSerializer
    pagination_class = MarketingPagination

    def get_queryset(self):
        qs = (
            Offer.objects.all()
            .prefetch_related('offer_products__product', 'offer_categories__category')
            .order_by('-created_at')
        )
        search = (self.request.query_params.get('search') or '').strip()
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(description__icontains=search))

        is_active = self.request.query_params.get('is_active')
        if is_active in ('true', 'false'):
            qs = qs.filter(is_active=(is_active == 'true'))

        applicable_type = (self.request.query_params.get('applicable_type') or '').strip()
        if applicable_type:
            qs = qs.filter(applicable_type=applicable_type)
        return qs


class AdminCouponViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminPanelUser]
    serializer_class = AdminCouponSerializer
    pagination_class = MarketingPagination

    def get_queryset(self):
        qs = Coupon.objects.all().order_by('-created_at')
        search = (self.request.query_params.get('search') or '').strip()
        if search:
            qs = qs.filter(Q(code__icontains=search) | Q(description__icontains=search))

        is_active = self.request.query_params.get('is_active')
        if is_active in ('true', 'false'):
            qs = qs.filter(is_active=(is_active == 'true'))
        return qs

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.usages.exists():
            return Response(
                {
                    'detail': (
                        f'Coupon "{instance.code}" has been used in orders and cannot be deleted. '
                        'Deactivate it instead to preserve order audit history.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {
                    'detail': (
                        f'Coupon "{instance.code}" is linked to existing records and cannot be deleted. '
                        'Deactivate it instead.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'])
    def usages(self, request, pk=None):
        coupon = self.get_object()
        rows = (
            CouponUsage.objects.filter(coupon=coupon)
            .select_related('coupon', 'order', 'customer')
            .order_by('-created_at')
        )
        page = self.paginate_queryset(rows)
        if page is not None:
            return self.get_paginated_response(CouponUsageSerializer(page, many=True).data)
        return Response(CouponUsageSerializer(rows, many=True).data)
