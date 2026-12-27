from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (AdminCouponViewSet, AdminOfferViewSet,
                    DiscountPreviewView, PublicActiveOffersView)

router = DefaultRouter()
router.register(r'admin/offers', AdminOfferViewSet, basename='marketing-admin-offers')
router.register(r'admin/coupons', AdminCouponViewSet, basename='marketing-admin-coupons')

urlpatterns = [
    path('offers/active/', PublicActiveOffersView.as_view(), name='marketing-offers-active'),
    path('preview/', DiscountPreviewView.as_view(), name='marketing-discount-preview'),
    path('', include(router.urls)),
]
