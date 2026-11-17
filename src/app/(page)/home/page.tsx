import WelcomeBanner from "./includes/welcome-banner";
import AdminNotifications from "./includes/admin-notifications";
import SmsBalance from "./includes/sms-balance";
import QuickActions from "./includes/quick-actions";
import ManagementModules from "./includes/management-modules";
import StudentExperience from "./includes/student-experience";

export default function Page() {
  return (
    <div className="flex flex-col gap-7">
      <WelcomeBanner />
      <div className="flex flex-col gap-3">
        <AdminNotifications />
        <SmsBalance />
      </div>
      <QuickActions />
      <ManagementModules />
      <StudentExperience />
    </div>
  );
}
