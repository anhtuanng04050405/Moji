import { MessageCircle } from "lucide-react";

export const MojiLogo = ({ size = "md" }: { size?: "sm" | "md" }) => {
  const box = size === "sm" ? "size-9 rounded-xl" : "size-11 rounded-2xl";
  const icon = size === "sm" ? "size-5" : "size-6";
  const text = size === "sm" ? "text-xl" : "text-2xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${box} bg-gradient-purple text-primary-foreground flex items-center justify-center shadow-md`}
      >
        <MessageCircle className={icon} />
      </div>
      <span className={`${text} font-bold tracking-tight text-gradient-purple`}>
        Moji
      </span>
    </div>
  );
};
