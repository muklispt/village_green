from django.contrib import admin

from .models import Coupon, CouponUsage, Offer, OfferCategory, OfferProduct


class OfferProductInline(admin.TabularInline):
    model = OfferProduct
    extra = 0


class OfferCategoryInline(admin.TabularInline):
    model = OfferCategory
    extra = 0


@admin.register(Offer)
class OfferAdmin(admin.ModelAdmin):
    list_display = ('name', 'discount_type', 'discount_value', 'applicable_type', 'is_active', 'start_date', 'end_date')
    list_filter = ('discount_type', 'applicable_type', 'is_active')
    search_fields = ('name', 'description')
    inlines = (OfferProductInline, OfferCategoryInline)


@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = ('code', 'discount_type', 'discount_value', 'used_count', 'usage_limit', 'is_active', 'start_date', 'end_date')
    list_filter = ('discount_type', 'is_active', 'first_order_only')
    search_fields = ('code', 'description')
    readonly_fields = ('used_count',)


@admin.register(CouponUsage)
class CouponUsageAdmin(admin.ModelAdmin):
    list_display = ('coupon', 'order', 'customer', 'discount_amount', 'status', 'created_at')
    list_filter = ('status',)
    search_fields = ('coupon__code', 'order__order_number', 'customer__email')
    readonly_fields = ('coupon', 'order', 'customer', 'discount_amount', 'status', 'release_reason', 'released_at', 'created_at')
