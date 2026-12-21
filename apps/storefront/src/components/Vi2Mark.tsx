import Image from "next/image";

// The Vi2 logo mark where a page used to print "VI2" as text.
const MARK = {
  black: { src: "/brand/vi2-logo-mark-black.png", ratio: 224 / 371 },
  white: { src: "/brand/vi2-logo-mark-white.png", ratio: 660 / 1038 },
};

export default function Vi2Mark({ height, tone = "black" }: { height: number; tone?: keyof typeof MARK }) {
  const mark = MARK[tone];
  return <Image src={mark.src} alt="Vi2" width={Math.round(height * mark.ratio)} height={height} />;
}
