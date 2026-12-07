import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import NotificationList from "./notification-list";

const NotificationPage = () => {
  return (
    <>
      <Meta
        title="Notification"
        description="Track, manage, and process all orders in one place."
      />

      <PageTitle
        title="Notification"
        description="Track, manage, and process all orders in one place."
      />

      <NotificationList />
    </>
  );
};

export default NotificationPage;
