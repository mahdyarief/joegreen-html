import { Avatar, Card, Col, Divider, Row, Typography } from "antd";
import { useAuth } from "~/providers/auth-provider";

const { Title, Text } = Typography;

const ProfileCard = () => {
  const contactInfo = {
    name: "Alexander Supertramp",
    phone: "0412 345 678",
    address: "Maxwell House 20 Maxwell Road #12–05",
    landmark: "Near City Hall",
    company: "GreenLeaf Organics",
    email: "Alexandersupertramp@gmail.com",
    postalCode: "314955",
  };
  const { user } = useAuth();
  
  return (
    <div className=" flex justify-center flex-col">
      <div className=" p-8 text-white">
        <div className="flex items-center text-center flex-col gap-4">
          <div className="inline-flex rounded-full p-[3px] border-2 border-[#39B147]">
            <Avatar
              size={100}
              className="rounded-full"
            />
          </div>
          <div>
            <Title level={2} className="!font-bold">
              {contactInfo.name}
            </Title>
            <Text className="!text-[#909090] text-lg">{contactInfo.email}</Text>
          </div>
        </div>
      </div>
      <Divider />

      <div className="p-8">
        <Row gutter={[32, 0]}>
          {/* ROW 1 */}
          <Col span={12}>
            <Text type="secondary">NAME</Text>
            <div className="mt-1 font-semibold text-lg">{contactInfo.name}</div>
            <Divider />
          </Col>

          <Col span={12}>
            <Text type="secondary">COMPANY</Text>
            <div className="mt-1 font-semibold text-lg">
              {contactInfo.company}
            </div>
            <Divider />
          </Col>

          {/* ROW 2 */}
          <Col span={12}>
            <Text type="secondary">PHONE</Text>
            <div className="mt-1 font-semibold text-lg">
              {contactInfo.phone}
            </div>
            <Divider />
          </Col>

          <Col span={12}>
            <Text type="secondary">EMAIL</Text>
            <div className="mt-1 font-semibold text-lg break-all">
              {contactInfo.email}
            </div>
            <Divider />
          </Col>

          {/* ROW 3 */}
          <Col span={12}>
            <Text type="secondary">ADDRESS</Text>
            <div className="mt-1 font-semibold text-lg">
              {contactInfo.address}
            </div>
            <Divider />
          </Col>

          <Col span={12}>
            <Text type="secondary">POSTAL CODE</Text>
            <div className="mt-1 font-semibold text-lg">
              {contactInfo.postalCode}
            </div>
            <Divider />
          </Col>

          {/* ROW 4 */}
          <Col span={12}>
            <Text type="secondary">
              OTHER DETAILS (E.G BLOCK / UNIT NO., LANDMARKS)
            </Text>
            <div className="mt-1 font-semibold text-lg">
              {contactInfo.landmark}
            </div>
            <Divider />
          </Col>
        </Row>
      </div>
    </div>
  );
};

export default ProfileCard;
