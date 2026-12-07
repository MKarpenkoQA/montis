import { createContext, useContext, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { parseRoute, type Route } from "./routes";

type NavigationValue = {
  route: Route;
  navigate: (href: string) => void;
};

export const NavigationContext = createContext<NavigationValue | null>(null);

export const useNavigation = (): NavigationValue => {
  const value = useContext(NavigationContext);
  if (!value) throw new Error("useNavigation must be used inside NavigationContext");
  return value;
};

/** Внутренняя ссылка: переход без перезагрузки страницы (обычная ссылка для поисковиков и middle-click). */
export const AppLink = ({
  href,
  children,
  onClick,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => {
  const navigation = useContext(NavigationContext);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || !navigation) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (rest.target && rest.target !== "_self") return;
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin || !parseRoute(url.pathname)) return;
    event.preventDefault();
    navigation.navigate(url.pathname + url.search + url.hash);
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
};
