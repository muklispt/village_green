from rest_framework import serializers

from . import offer_services
from .models import Coupon, CouponUsage, Offer
from .validators import (normalize_coupon_code, validate_coupon_code,
                         validate_date_range, validate_discount_rules)


class PublicOfferSerializer(serializers.ModelSerializer):
    """Customer-safe read-only view of an active promotional offer."""

    product_ids = serializers.SerializerMethodField()
    category_ids = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = (
            'id', 'name', 'description', 'discount_type', 'discount_value',
            'applicable_type', 'product_ids', 'category_ids',
            'minimum_order_amount', 'maximum_discount',
            'start_date', 'end_date',
        )
        read_only_fields = fields

    def get_product_ids(self, obj):
        return [str(link.product_id) for link in obj.offer_products.all()]

    def get_category_ids(self, obj):
        return [str(link.category_id) for link in obj.offer_categories.all()]


class AdminOfferSerializer(serializers.ModelSerializer):
    """Admin CRUD serializer. All writes delegate to offer_services for atomic validation."""

    product_ids = serializers.ListField(
        child=serializers.UUIDField(), required=False, write_only=True, default=None, allow_null=True,
    )
    category_ids = serializers.ListField(
        child=serializers.UUIDField(), required=False, write_only=True, default=None, allow_null=True,
    )
    products_detail = serializers.SerializerMethodField()
    categories_detail = serializers.SerializerMethodField()
    is_live = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = (
            'id', 'name', 'description', 'discount_type', 'discount_value',
            'applicable_type', 'minimum_order_amount', 'maximum_discount',
            'start_date', 'end_date', 'is_active', 'is_live',
            'product_ids', 'category_ids',
            'products_detail', 'categories_detail',
            'created_by', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'is_live', 'products_detail', 'categories_detail', 'created_by', 'created_at', 'updated_at')

    def get_is_live(self, obj):
        return obj.is_live()

    def get_products_detail(self, obj):
        return [
            {'id': str(link.product_id), 'name': link.product.name}
            for link in obj.offer_products.select_related('product').all()
        ]

    def get_categories_detail(self, obj):
        return [
            {'id': str(link.category_id), 'name': link.category.name}
            for link in obj.offer_categories.select_related('category').all()
        ]

    def create(self, validated_data):
        product_ids = validated_data.pop('product_ids', None) or ()
        category_ids = validated_data.pop('category_ids', None) or ()
        request = self.context.get('request')
        created_by = request.user if request and request.user.is_authenticated else None
        return offer_services.create_offer(
            fields=validated_data,
            product_ids=product_ids,
            category_ids=category_ids,
            created_by=created_by,
        )

    def update(self, instance, validated_data):
        product_ids = validated_data.pop('product_ids', None)
        category_ids = validated_data.pop('category_ids', None)
        return offer_services.update_offer(
            instance,
            fields=validated_data,
            product_ids=product_ids,
            category_ids=category_ids,
        )


class AdminCouponSerializer(serializers.ModelSerializer):
    """Admin CRUD serializer for discount coupons."""

    is_within_window = serializers.SerializerMethodField()

    class Meta:
        model = Coupon
        fields = (
            'id', 'code', 'description', 'discount_type', 'discount_value',
            'minimum_order_amount', 'maximum_discount',
            'usage_limit', 'usage_limit_per_customer', 'used_count',
            'start_date', 'end_date', 'is_active', 'first_order_only',
            'is_within_window', 'created_by', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'used_count', 'is_within_window', 'created_by', 'created_at', 'updated_at')

    def get_is_within_window(self, obj):
        return obj.is_within_window()

    def validate_code(self, value):
        normalized = normalize_coupon_code(value)
        try:
            validate_coupon_code(normalized)
        except Exception as exc:
            raise serializers.ValidationError(str(exc.message if hasattr(exc, 'message') else exc))
        qs = Coupon.objects.filter(code=normalized)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A coupon with this code already exists.')
        return normalized

    def validate(self, attrs):
        instance = self.instance
        discount_type = attrs.get('discount_type', instance.discount_type if instance else None)
        discount_value = attrs.get('discount_value', instance.discount_value if instance else None)
        maximum_discount = attrs.get('maximum_discount', instance.maximum_discount if instance else None)
        start_date = attrs.get('start_date', instance.start_date if instance else None)
        end_date = attrs.get('end_date', instance.end_date if instance else None)
        minimum_order_amount = attrs.get('minimum_order_amount', instance.minimum_order_amount if instance else 0)
        usage_limit = attrs.get('usage_limit', instance.usage_limit if instance else None)
        usage_limit_per_customer = attrs.get(
            'usage_limit_per_customer', instance.usage_limit_per_customer if instance else None,
        )

        errors = validate_discount_rules(discount_type, discount_value, maximum_discount, allow_maximum_for_fixed=False)
        errors.update(validate_date_range(start_date, end_date))

        if minimum_order_amount is not None and minimum_order_amount < 0:
            errors['minimum_order_amount'] = 'Minimum order amount cannot be negative.'
        if usage_limit is not None and usage_limit < 1:
            errors['usage_limit'] = 'Must be at least 1, or left empty for unlimited.'
        if usage_limit_per_customer is not None and usage_limit_per_customer < 1:
            errors['usage_limit_per_customer'] = 'Must be at least 1, or left empty for unlimited.'
        if instance and usage_limit is not None and instance.used_count > usage_limit:
            errors['usage_limit'] = 'Usage limit cannot be below the number of uses so far.'

        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    def create(self, validated_data):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            validated_data['created_by'] = request.user
        return super().create(validated_data)


class CouponUsageSerializer(serializers.ModelSerializer):
    coupon_code = serializers.CharField(source='coupon.code', read_only=True)
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    customer_email = serializers.CharField(source='customer.email', read_only=True)

    class Meta:
        model = CouponUsage
        fields = (
            'id', 'coupon', 'coupon_code', 'order', 'order_number',
            'customer_email', 'discount_amount', 'status',
            'release_reason', 'released_at', 'created_at',
        )
        read_only_fields = fields


class DiscountPreviewRequestSerializer(serializers.Serializer):
    coupon_code = serializers.CharField(max_length=30, required=False, allow_blank=True, default='')
    items = serializers.ListField(
        child=serializers.DictField(), required=False, allow_empty=True,
    )
