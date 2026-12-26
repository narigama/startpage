import { getBackgroundPreset } from "@/lib/backgrounds";
import type { BackgroundId } from "@/lib/backgrounds";
import { DitherShader } from "@/lib/dither";
import type { DitherPalette } from "@/lib/dither";
import type { SkyUniforms } from "@/lib/weather";

export interface HorizonBackdropProps {
  background: BackgroundId;
  cell?: number;
  palette: DitherPalette;
  uniforms: SkyUniforms;
}

export function HorizonBackdrop({
  background,
  cell = 1,
  palette,
  uniforms,
}: HorizonBackdropProps) {
  const preset = getBackgroundPreset(background);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none select-none" aria-hidden="true">
      <DitherShader
        field={preset.field}
        uniforms={uniforms}
        matrix="bayer8"
        cell={cell}
        fps={30}
        speed={preset.speed}
        stillTime={preset.stillTime}
        palette={palette}
        paletteTransitionMs={2000}
        className="h-full w-full"
      />
    </div>
  );
}
