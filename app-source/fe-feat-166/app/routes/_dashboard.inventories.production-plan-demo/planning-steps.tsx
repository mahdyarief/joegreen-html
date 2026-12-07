import { AppstoreOutlined, ProfileOutlined, UnorderedListOutlined, CheckSquareOutlined } from "@ant-design/icons";
import ArrowRightIcon from "~/assets/arrow-right-icon";

const steps = [
  { title: "Select Sources", icon: <ProfileOutlined /> },
  { title: "Auto Bundle", icon: <AppstoreOutlined /> },
  { title: "Auto Lane", icon: <UnorderedListOutlined /> },
  { title: "Summary", icon: <CheckSquareOutlined /> },
];

// Match the Sales Order wizard without coupling the two feature implementations.
export default function PlanningSteps({ current }: { current: number }) {
  return <nav aria-label="Production planning progress" className="ppd-steps">
    <ol className="ppd-step-list">
      {steps.map((step, index) => <li key={step.title}
        className={`ppd-step ${current >= index ? "ppd-step-reached" : ""}`}
        aria-current={current === index ? "step" : undefined}>
        <span className="ppd-step-icon" aria-hidden="true">{step.icon}</span>
        <span className="ppd-step-title">{step.title}</span>
        {index < steps.length - 1 && <span className="ppd-step-connector" aria-hidden="true"><span className="ppd-step-arrow"><ArrowRightIcon className="size-2.5" /></span></span>}
      </li>)}
    </ol>
  </nav>;
}
