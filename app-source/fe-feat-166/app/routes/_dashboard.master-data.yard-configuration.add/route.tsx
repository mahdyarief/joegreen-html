import YardConfigurationForm from "~/components/yard-configuration-form";
import { withPermission } from "~/lib/permission";
function CreateYard() { return <YardConfigurationForm mode="create" />; }
export default withPermission(CreateYard, "master_data.yard_configuration.create");
