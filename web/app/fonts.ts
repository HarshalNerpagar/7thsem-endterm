import localFont from "next/font/local";

// Full upstream files, not Google subsets: the subsets drop →, ∅, ⇒ and Greek.
// Inter Variable 4.1 (npm inter-ui) and JetBrains Mono 2.304 webfonts (npm jetbrains-mono),
// both SIL OFL 1.1; licences sit next to the files in app/fonts/.
export const inter = localFont({
  src: [
    { path: "./fonts/InterVariable.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/InterVariable-Italic.woff2", weight: "100 900", style: "italic" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const jetbrains = localFont({
  src: [
    { path: "./fonts/JetBrainsMono-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/JetBrainsMono-Italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/JetBrainsMono-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/JetBrainsMono-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/JetBrainsMono-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-jetbrains",
  display: "swap",
  preload: false,
});
