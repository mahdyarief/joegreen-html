import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import ProfileCard from "./profile-card";

const SettingsProfilePage = () => {
  return (
    <>
      <Meta
        title="My Profile"
        description="View past purchases, track delivery progress, and manage your order records easily."
      />
      <PageTitle
        title="My Profile"
        description="Manage your personal details and keep your information up to date."
      />
      <ProfileCard />
    </>
  );
};

export default SettingsProfilePage;
