import { NotificationsList } from '@/components/notifications-list';

export const metadata = {
  title: 'Notifications | PrimeMart Seller',
  description: 'Seller updates — new orders, reviews, mentions, and announcements.',
};

export default function SellerNotificationsPage() {
  return <NotificationsList />;
}