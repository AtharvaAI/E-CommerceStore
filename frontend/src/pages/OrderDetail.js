import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useAuth } from '../contexts/AuthContext';
import { orderService, handleApiError } from '../services/api';

const formatPrice = (price = 0) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);

const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });

const statusColors = {
  pending: '#ffc107', confirmed: '#007bff', processing: '#6f42c1', shipped: '#fd7e14',
  delivered: '#28a745', cancelled: '#dc3545', refunded: '#6c757d', paid: '#28a745', failed: '#dc3545'
};

const Badge = ({ value, label }) => (
  <span style={{
    backgroundColor: statusColors[value] || '#6c757d', color: 'white', padding: '0.25rem 0.75rem',
    borderRadius: '15px', fontSize: '0.875rem', fontWeight: 'bold', textTransform: 'capitalize'
  }}>
    {label || value}
  </span>
);

const OrderDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: order, isLoading, error } = useQuery(
    ['order', id],
    () => orderService.getOrder(id),
    { select: (response) => response.data, enabled: !!user }
  );

  const cancel = useMutation(
    () => orderService.cancelOrder(id, { reason: 'Cancelled by customer' }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['order', id]);
        queryClient.invalidateQueries(['orders']);
      }
    }
  );

  if (isLoading) {
    return <div className="container" style={{ padding: '2rem' }}>Loading order...</div>;
  }

  if (error || !order || (user && order.userId !== user._id)) {
    return (
      <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>Order not found</h2>
        <Link to="/orders" className="btn btn-primary">Back to Orders</Link>
      </div>
    );
  }

  const { pricing, shippingAddress: addr, shipping } = order;
  const canCancel = ['pending', 'confirmed', 'processing'].includes(order.status);

  return (
    <div className="container" style={{ padding: '2rem 0' }}>
      <Link to="/orders" style={{ display: 'inline-block', marginBottom: '1rem' }}>
        &larr; Back to Orders
      </Link>

      <div className="card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ marginBottom: '0.5rem' }}>Order #{order.orderNumber}</h2>
            <p style={{ color: '#6c757d', marginBottom: '0.75rem' }}>Placed on {formatDate(order.createdAt)}</p>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Badge value={order.status} />
              <Badge
                value={order.paymentStatus}
                label={order.paymentStatus === 'paid' ? 'Paid' : `Payment ${order.paymentStatus}`}
              />
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#007bff' }}>
              {formatPrice(pricing.total)}
            </div>
            <div style={{ color: '#6c757d' }}>
              Payment: {order.paymentMethod.replace(/_/g, ' ')}
            </div>
          </div>
        </div>

        <h4 style={{ margin: '1.5rem 0 1rem' }}>Items</h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {order.items.map((item) => (
            <div key={item._id || item.productId} style={{
              display: 'flex', gap: '1rem', alignItems: 'center', padding: '0.75rem',
              backgroundColor: '#f8f9fa', borderRadius: '8px'
            }}>
              {item.productDetails.image && (
                <img src={item.productDetails.image} alt={item.productDetails.name}
                  style={{ width: 80, height: 54, objectFit: 'cover', borderRadius: 6 }} />
              )}
              <div style={{ flex: 1 }}>
                <Link to={`/products/${item.productId}`} style={{ fontWeight: 'bold' }}>
                  {item.productDetails.name}
                </Link>
                <div style={{ color: '#6c757d', fontSize: '0.9rem' }}>
                  SKU: {item.productDetails.sku} &bull; Qty: {item.quantity} &bull; {formatPrice(item.price)} each
                </div>
              </div>
              <div style={{ fontWeight: 'bold' }}>{formatPrice(item.total)}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-2" style={{ gap: '2rem', marginTop: '1.5rem' }}>
          <div>
            <h4 style={{ marginBottom: '0.75rem' }}>Shipping Address</h4>
            <div style={{ color: '#6c757d' }}>
              <p>{addr.firstName} {addr.lastName}</p>
              <p>{addr.street}</p>
              <p>{addr.city}, {addr.state} {addr.zipCode}</p>
              <p>{addr.country}</p>
              {addr.phone && <p>Phone: {addr.phone}</p>}
            </div>

            <h4 style={{ margin: '1.25rem 0 0.75rem' }}>Delivery</h4>
            <div style={{ color: '#6c757d' }}>
              <p><strong>Method:</strong> {shipping.method}</p>
              {shipping.carrier && <p><strong>Carrier:</strong> {shipping.carrier}</p>}
              {shipping.trackingNumber && <p><strong>Tracking:</strong> {shipping.trackingNumber}</p>}
              {shipping.estimatedDelivery && (
                <p><strong>Estimated delivery:</strong> {formatDate(shipping.estimatedDelivery)}</p>
              )}
              {shipping.deliveredAt && (
                <p style={{ color: '#28a745' }}><strong>Delivered:</strong> {formatDate(shipping.deliveredAt)}</p>
              )}
            </div>
          </div>

          <div>
            <h4 style={{ marginBottom: '0.75rem' }}>Order Summary</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <Row label="Subtotal" value={formatPrice(pricing.subtotal)} />
              <Row label="Shipping" value={pricing.shipping ? formatPrice(pricing.shipping) : 'Free'} />
              <Row label="Tax" value={formatPrice(pricing.tax)} />
              {pricing.discount > 0 && <Row label="Discount" value={`-${formatPrice(pricing.discount)}`} />}
              <div style={{ borderTop: '1px solid #e9ecef', paddingTop: '0.5rem', fontWeight: 'bold' }}>
                <Row label="Total" value={formatPrice(pricing.total)} />
              </div>
            </div>
            {order.customerNotes && (
              <p style={{ marginTop: '1rem', color: '#6c757d' }}><strong>Notes:</strong> {order.customerNotes}</p>
            )}
          </div>
        </div>

        {canCancel && (
          <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid #e9ecef' }}>
            <button
              className="btn btn-secondary"
              disabled={cancel.isLoading}
              onClick={() => window.confirm('Are you sure you want to cancel this order?') && cancel.mutate()}
            >
              {cancel.isLoading ? 'Cancelling...' : 'Cancel Order'}
            </button>
            {cancel.isError && (
              <p style={{ color: '#dc3545', marginTop: '0.5rem' }}>{handleApiError(cancel.error)}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const Row = ({ label, value }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
    <span>{label}</span><span>{value}</span>
  </div>
);

export default OrderDetail;
