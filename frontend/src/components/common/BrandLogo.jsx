import spendwiseLogo from "../../assets/spendwise-logo.png";

const SIZE_CLASSES = {
  sm: "h-8 w-8 rounded-xl",
  md: "h-10 w-10 rounded-xl",
  lg: "h-12 w-12 rounded-2xl",
  xl: "h-14 w-14 rounded-2xl",
};

export default function BrandLogo({ size = "md", className = "" }) {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <img
      src={spendwiseLogo}
      alt="SpendWise logo"
      className={`shrink-0 object-contain select-none shadow-xs ${sizeClass} ${className}`.trim()}
    />
  );
}
