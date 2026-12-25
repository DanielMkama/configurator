import { Configurator } from "@/components/Configurator";
import { MobileNotice } from "@/components/MobileNotice";

export default function Home() {
  return (
    <>
      <div className="md:hidden">
        <MobileNotice />
      </div>
      <div className="hidden md:block">
        <Configurator />
      </div>
    </>
  );
}
