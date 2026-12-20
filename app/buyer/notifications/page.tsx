import { NotificationsList } from '@/components/notifications-list';

export const metadata = {
  title: 'Notifications | PrimeMart',
  description: 'Your PrimeMart activity — mentions, follows, reviews, and announcements.',
};

export default function BuyerNotificationsPage() {
  return <NotificationsList />;
}