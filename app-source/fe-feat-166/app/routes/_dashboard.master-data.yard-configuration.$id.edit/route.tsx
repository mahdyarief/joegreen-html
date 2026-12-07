import YardConfigurationForm from "~/components/yard-configuration-form";
import { withPermission } from "~/lib/permission";
function EditYard() { return <YardConfigurationForm mode="edit" />; }
export default withPermission(EditYard, "master_data.yard_configuration.update");
