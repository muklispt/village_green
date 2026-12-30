from django.urls import path
from marketing.views import AdminCouponViewSet, AdminOfferViewSet
from orders.views import (AdminOrderCancelView, AdminOrderDetailView,
                          AdminOrderListView, AdminOrderStatusView)
from product.views import ProductCategoryViewSet, AdminProductReviewViewSet

urlpatterns = [
    # Admin Orders API endpoints
    path('orders/', AdminOrderListView.as_view(), name='admin-orders-list'),
    path('orders/<uuid:pk>/', AdminOrderDetailView.as_view(), name='admin-orders-detail'),
    path('orders/<uuid:pk>/status/', AdminOrderStatusView.as_view(), name='admin-orders-status'),
    path('orders/<uuid:pk>/cancel/', AdminOrderCancelView.as_view(), name='admin-orders-cancel'),

    # Admin Categories API endpoints
    path('categories/', ProductCategoryViewSet.as_view({
        'get': 'list',
        'post': 'create',
    }), name='admin-categories-list'),
    path('categories/<uuid:pk>/', ProductCategoryViewSet.as_view({
        'get': 'retrieve',
        'put': 'update',
        'patch': 'partial_update',
        'delete': 'destroy',
    }), name='admin-categories-detail'),

    # Admin Marketing API endpoints
    path('offers/', AdminOfferViewSet.as_view({
        'get': 'list',
        'post': 'create',
    }), name='admin-offers-list'),
    path('offers/<uuid:pk>/', AdminOfferViewSet.as_view({
        'get': 'retrieve',
        'put': 'update',
        'patch': 'partial_update',
        'delete': 'destroy',
    }), name='admin-offers-detail'),
    path('coupons/', AdminCouponViewSet.as_view({
        'get': 'list',
        'post': 'create',
    }), name='admin-coupons-list'),
    path('coupons/<uuid:pk>/', AdminCouponViewSet.as_view({
        'get': 'retrieve',
        'put': 'update',
        'patch': 'partial_update',
        'delete': 'destroy',
    }), name='admin-coupons-detail'),
    path('coupons/<uuid:pk>/usages/', AdminCouponViewSet.as_view({
        'get': 'usages',
    }), name='admin-coupons-usages'),

    # Admin Product Reviews & Ratings Moderation API endpoints
    path('reviews/', AdminProductReviewViewSet.as_view({
        'get': 'list',
    }), name='admin-reviews-list'),
    path('reviews/stats/', AdminProductReviewViewSet.as_view({
        'get': 'stats',
    }), name='admin-reviews-stats'),
    path('reviews/<uuid:pk>/', AdminProductReviewViewSet.as_view({
        'get': 'retrieve',
        'patch': 'partial_update',
        'delete': 'destroy',
    }), name='admin-reviews-detail'),
]
