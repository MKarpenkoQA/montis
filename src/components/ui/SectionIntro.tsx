import { Eyebrow } from "./Eyebrow";
import { RevealLines } from "./RevealLines";

type SectionIntroProps = {
  eyebrow: string;
  title: string;
  description: string;
  eyebrowClassName?: string;
  titleClassName?: string;
  descriptionClassName?: string;
  /** Уровень заголовка: h1 на внутренних страницах, h2 в секциях. */
  titleAs?: "h1" | "h2";
};

export const SectionIntro = ({
  eyebrow,
  title,
  description,
  eyebrowClassName = "",
  titleClassName = "",
  descriptionClassName = "",
  titleAs = "h2",
}: SectionIntroProps) => (
  <div className="grid md:grid-cols-12 gap-8 md:gap-10 items-end">
    <div className="md:col-span-7">
      <Eyebrow className={eyebrowClassName}>{eyebrow}</Eyebrow>
      <RevealLines as={titleAs} className={titleClassName} text={title} />
    </div>
    <p className={`md:col-span-5 leading-relaxed ${descriptionClassName}`}>{description}</p>
  </div>
);
