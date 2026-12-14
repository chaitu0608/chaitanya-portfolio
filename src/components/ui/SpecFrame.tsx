import type { ComponentPropsWithoutRef, ReactNode } from "react";

type FrameProps = ComponentPropsWithoutRef<"article"> & {
  label?: ReactNode;
  marker?: ReactNode;
};

export function SpecFrame({
  label,
  marker,
  children,
  className = "",
  ...props
}: FrameProps) {
  return (
    <article className={"frame " + className} {...props}>
      <div aria-hidden="true" className="glass-pane" />
      {label && (
        <div className="frame-label">
          <h3>{label}</h3>
          {marker}
        </div>
      )}
      {children}
    </article>
  );
}
