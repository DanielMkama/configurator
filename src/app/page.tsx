import { Configurator } from "@/components/Configurator";
import { MobileNotice } from "@/components/MobileNotice";

export default function Home() {
  return (
    <>
      <div className="phone-only">
        <MobileNotice />
      </div>
      <div className="no-phone">
        <Configurator />
      </div>
    </>
  );
}
