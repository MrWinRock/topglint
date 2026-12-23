/**
 * What the demo island shows. Songs, lyrics, people, meetings and files are
 * all invented: the page shows how Topglint looks, not anyone's content.
 */
import type { Lang } from "../i18n";

export interface LyricLine {
  start: number;
  end: number;
  words: string[];
}

export interface Track {
  title: string;
  artist: string;
  /** The app playing it: the player switches between them (its dots). */
  app: string;
  durationMs: number;
  cover: string;
  lyrics: LyricLine[] | null;
}

/** Lines repeated over the whole song, one every `every` ms. */
function lyrics(lines: string[], durationMs: number, every: number): LyricLine[] {
  const out: LyricLine[] = [{ start: 0, end: every, words: ["♪"] }];
  for (let i = 1; i * every < durationMs; i++) {
    out.push({ start: i * every, end: (i + 1) * every, words: lines[(i - 1) % lines.length].split(" ") });
  }
  return out;
}

const NEON = "radial-gradient(circle at 30% 25%, #ffb36b 0, transparent 45%), radial-gradient(circle at 75% 80%, #ff4f8b 0, transparent 50%), linear-gradient(135deg, #3a1c71, #d76d77 60%, #ffaf7b)";
const MIDNIGHT = "radial-gradient(circle at 70% 30%, #9be7ff 0, transparent 40%), linear-gradient(160deg, #0f2027, #203a43 50%, #2c7da0)";
const BLUE = "radial-gradient(circle at 30% 70%, #4facfe 0, transparent 50%), linear-gradient(200deg, #00c6fb, #005bea)";

/** Three sources playing at once, as in the app: music, a video, a film. */
export function tracks(lang: Lang): Track[] {
  return lang === "fr"
    ? [
        {
          title: "Néons",
          artist: "Les Nuits Claires",
          app: "Spotify",
          durationMs: 195_000,
          cover: NEON,
          lyrics: lyrics(
            [
              "Les rues s'allument une à une",
              "On marche sans savoir où",
              "La ville respire sous la lune",
              "Et la nuit n'est qu'à nous",
              "On danse sous les néons",
              "Les couleurs plein les yeux",
              "On oublie jusqu'à nos noms",
              "Le ciel devient lumineux",
            ],
            195_000,
            3600,
          ),
        },
        {
          title: "Minuit sur la ville",
          artist: "Orage Doux",
          app: "YouTube",
          durationMs: 222_000,
          cover: MIDNIGHT,
          lyrics: lyrics(
            [
              "Il est minuit sur la ville",
              "Les fenêtres parlent bas",
              "Tout paraît simple et fragile",
              "Quand tu marches avec moi",
              "Les voitures font des vagues",
              "Sur le bitume mouillé",
            ],
            222_000,
            4000,
          ),
        },
        { title: "Bleu outremer", artist: "Saison Basse", app: "Netflix", durationMs: 178_000, cover: BLUE, lyrics: null },
      ]
    : [
        {
          title: "Neon Lights",
          artist: "The Clear Nights",
          app: "Spotify",
          durationMs: 195_000,
          cover: NEON,
          lyrics: lyrics(
            [
              "The streets light up one by one",
              "We walk with nowhere to go",
              "The city breathes beneath the moon",
              "And the night is ours alone",
              "We dance under neon lights",
              "Colours filling up our eyes",
              "We forget our names tonight",
              "Till the morning starts to rise",
            ],
            195_000,
            3600,
          ),
        },
        {
          title: "Midnight Over Town",
          artist: "Soft Storm",
          app: "YouTube",
          durationMs: 222_000,
          cover: MIDNIGHT,
          lyrics: lyrics(
            [
              "It's midnight over town",
              "The windows whisper low",
              "Everything feels light and fragile",
              "When you walk with me so slow",
              "The cars draw silver waves",
              "Across the rain-soaked road",
            ],
            222_000,
            4000,
          ),
        },
        { title: "Ultramarine", artist: "Low Season", app: "Netflix", durationMs: 178_000, cover: BLUE, lyrics: null },
      ];
}

export interface DemoNotification {
  id: number;
  app: string;
  letter: string;
  color: string;
  title: string;
  body: string;
  minutesAgo: number;
}

let nextId = 1;
type NotificationText = Omit<DemoNotification, "id" | "minutesAgo">;
const NOTIFICATIONS: Record<Lang, NotificationText[]> = {
  fr: [
    { app: "Discord", letter: "D", color: "#5865f2", title: "Léa", body: "On se retrouve à 20 h devant le ciné ?" },
    { app: "Outlook", letter: "O", color: "#0a64c9", title: "Point d'équipe déplacé", body: "La réunion de demain passe à 15 h 30, même salle." },
    { app: "WhatsApp", letter: "W", color: "#1fa855", title: "Maman", body: "Tu rentres pour le dîner ce soir ?" },
    { app: "Steam", letter: "S", color: "#1b2838", title: "Téléchargement terminé", body: "Votre jeu est installé et prêt à être lancé." },
    { app: "Teams", letter: "T", color: "#5b5fc7", title: "Hugo a partagé un fichier", body: "maquette-v3.fig · « Dis-moi ce que tu en penses »" },
  ],
  en: [
    { app: "Discord", letter: "D", color: "#5865f2", title: "Lea", body: "Meet you at 8 pm in front of the cinema?" },
    { app: "Outlook", letter: "O", color: "#0a64c9", title: "Team meeting moved", body: "Tomorrow's meeting moves to 3:30 pm, same room." },
    { app: "WhatsApp", letter: "W", color: "#1fa855", title: "Mum", body: "Are you coming home for dinner tonight?" },
    { app: "Steam", letter: "S", color: "#1b2838", title: "Download complete", body: "Your game is installed and ready to play." },
    { app: "Teams", letter: "T", color: "#5b5fc7", title: "Hugo shared a file", body: "mockup-v3.fig · “Let me know what you think”" },
  ],
};

export function makeNotification(index: number, lang: Lang): DemoNotification {
  const list = NOTIFICATIONS[lang];
  return { ...list[index % list.length], id: nextId++, minutesAgo: 0 };
}

export function initialNotifications(lang: Lang): DemoNotification[] {
  return [makeNotification(1, lang), makeNotification(2, lang)].map((n, i) => ({ ...n, minutesAgo: 4 + i * 9 }));
}

export type LaunchKind = "app" | "image" | "video" | "music" | "document";

export interface LaunchItem {
  kind: LaunchKind;
  title: string;
  sub?: string;
  letter?: string;
  color?: string;
}

export function apps(lang: Lang): LaunchItem[] {
  const fr = lang === "fr";
  return [
    { kind: "app", title: "Spotify", letter: "S", color: "#1db954" },
    { kind: "app", title: "Discord", letter: "D", color: "#5865f2" },
    { kind: "app", title: "Google Chrome", letter: "C", color: "#e8a317" },
    { kind: "app", title: fr ? "Explorateur de fichiers" : "File Explorer", letter: fr ? "E" : "F", color: "#e9b949" },
    { kind: "app", title: "Visual Studio Code", letter: "V", color: "#1f8ad2" },
    { kind: "app", title: fr ? "Bloc-notes" : "Notepad", letter: fr ? "B" : "N", color: "#3a7bd5" },
    { kind: "app", title: "Paint", letter: "P", color: "#e0457b" },
    { kind: "app", title: fr ? "Calculatrice" : "Calculator", letter: "C", color: "#4a4a52" },
    { kind: "app", title: fr ? "Paramètres" : "Settings", letter: fr ? "P" : "S", color: "#5a5a64" },
    { kind: "app", title: "Steam", letter: "S", color: "#1b2838" },
    { kind: "app", title: "Microsoft Word", letter: "W", color: "#2b579a" },
    { kind: "app", title: "Microsoft Excel", letter: "X", color: "#217346" },
  ];
}

export function files(lang: Lang): LaunchItem[] {
  return lang === "fr"
    ? [
        { kind: "document", title: "rapport-de-stage.pdf", sub: "Documents · hier" },
        { kind: "document", title: "Rapport budget 2026.xlsx", sub: "D:\\Projets · 12 oct." },
        { kind: "image", title: "vacances-plage.jpg", sub: "Images · 14 août" },
        { kind: "image", title: "photo-du-chat.png", sub: "Bureau · lundi" },
        { kind: "image", title: "capture-ecran-2026.png", sub: "Images\\Captures · aujourd'hui" },
        { kind: "video", title: "cours-de-maths.mp4", sub: "Vidéos · 2 oct." },
        { kind: "video", title: "anniversaire-mamie.mov", sub: "D:\\Souvenirs · 3 juin" },
        { kind: "music", title: "playlist-ete.mp3", sub: "Musique · 21 juil." },
        { kind: "document", title: "CV-2026.docx", sub: "Documents · 9 sept." },
        { kind: "document", title: "notes-reunion.txt", sub: "Bureau · aujourd'hui" },
      ]
    : [
        { kind: "document", title: "internship-report.pdf", sub: "Documents · yesterday" },
        { kind: "document", title: "Budget report 2026.xlsx", sub: "D:\\Projects · 12 Oct" },
        { kind: "image", title: "beach-holiday.jpg", sub: "Pictures · 14 Aug" },
        { kind: "image", title: "cat-photo.png", sub: "Desktop · Monday" },
        { kind: "image", title: "screenshot-2026.png", sub: "Pictures\\Screenshots · today" },
        { kind: "video", title: "maths-lesson.mp4", sub: "Videos · 2 Oct" },
        { kind: "video", title: "grandma-birthday.mov", sub: "D:\\Memories · 3 Jun" },
        { kind: "music", title: "summer-playlist.mp3", sub: "Music · 21 Jul" },
        { kind: "document", title: "CV-2026.docx", sub: "Documents · 9 Sep" },
        { kind: "document", title: "meeting-notes.txt", sub: "Desktop · today" },
      ];
}

export interface AppVolume {
  name: string;
  letter: string;
  color: string;
  level: number;
  muted: boolean;
}

export const outputs = (lang: Lang) =>
  lang === "fr" ? ["Haut-parleurs", "Casque sans fil", "Écran HDMI"] : ["Speakers", "Wireless headphones", "HDMI display"];

export const APP_VOLUMES: AppVolume[] = [
  { name: "Spotify", letter: "S", color: "#1db954", level: 80, muted: false },
  { name: "Discord", letter: "D", color: "#5865f2", level: 45, muted: false },
  { name: "Google Chrome", letter: "C", color: "#e8a317", level: 100, muted: false },
];

export type ClipKind = "text" | "link";

export interface ClipItem {
  id: number;
  kind: ClipKind;
  text: string;
  minutesAgo: number;
}

let nextClip = 1;
export function makeClip(text: string, minutesAgo = 0): ClipItem {
  const kind: ClipKind = /^https?:\/\/\S+$/.test(text.trim()) ? "link" : "text";
  return { id: nextClip++, kind, text: text.trim(), minutesAgo };
}

export const initialClips = (lang: Lang) =>
  lang === "fr"
    ? [
        makeClip("https://github.com/MrWinRock/topglint", 2),
        makeClip("Rendez-vous jeudi 14 h, 12 rue des Lilas, 2e étage.", 6),
        makeClip("Merci pour ton retour, je corrige ça ce soir !", 15),
      ]
    : [
        makeClip("https://github.com/MrWinRock/topglint", 2),
        makeClip("See you Thursday at 2 pm, 12 Lilac Street, 2nd floor.", 6),
        makeClip("Thanks for the feedback, I'll fix it tonight!", 15),
      ];

/** A desktop file the visitor can drag onto the island. */
export interface DesktopFile {
  name: string;
  size: number;
  kind: "image" | "document" | "music";
}

export const desktopFiles = (lang: Lang): DesktopFile[] =>
  lang === "fr"
    ? [
        { name: "vacances.jpg", size: 2_480_000, kind: "image" },
        { name: "rapport.pdf", size: 812_000, kind: "document" },
        { name: "playlist-ete.mp3", size: 6_200_000, kind: "music" },
      ]
    : [
        { name: "holiday.jpg", size: 2_480_000, kind: "image" },
        { name: "report.pdf", size: 812_000, kind: "document" },
        { name: "summer-playlist.mp3", size: 6_200_000, kind: "music" },
      ];

/** A meeting or an event of the demo's calendar, minutes from now. */
export interface DemoEvent {
  id: string;
  title: string;
  /** Minutes from now; whole days for "allDay". */
  inMinutes: number;
  lengthMinutes: number;
  service: "Meet" | "Teams" | "Zoom" | null;
  location: string;
  /** Days from today (0 today, 1 tomorrow). */
  day: number;
}

export const demoEvents = (lang: Lang): DemoEvent[] =>
  lang === "fr"
    ? [
        { id: "daily", title: "Daily de l'équipe", inMinutes: 10, lengthMinutes: 15, service: "Meet", location: "", day: 0 },
        { id: "review", title: "Revue du sprint", inMinutes: 190, lengthMinutes: 60, service: "Teams", location: "", day: 0 },
        { id: "sport", title: "Sport", inMinutes: 1500, lengthMinutes: 60, service: null, location: "Salle de sport", day: 1 },
      ]
    : [
        { id: "daily", title: "Team stand-up", inMinutes: 10, lengthMinutes: 15, service: "Meet", location: "", day: 0 },
        { id: "review", title: "Sprint review", inMinutes: 190, lengthMinutes: 60, service: "Teams", location: "", day: 0 },
        { id: "sport", title: "Gym", inMinutes: 1500, lengthMinutes: 60, service: null, location: "Gym", day: 1 },
      ];

/** Links to the Topglint repository. */
export const SITE_QR = {
  size: 29,
  path: "M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM8 0h1v1h-1zM9 0h1v1h-1zM10 0h1v1h-1zM11 0h1v1h-1zM12 0h1v1h-1zM13 0h1v1h-1zM18 0h1v1h-1zM22 0h1v1h-1zM23 0h1v1h-1zM24 0h1v1h-1zM25 0h1v1h-1zM26 0h1v1h-1zM27 0h1v1h-1zM28 0h1v1h-1zM0 1h1v1h-1zM6 1h1v1h-1zM9 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM8 2h1v1h-1zM10 2h1v1h-1zM13 2h1v1h-1zM14 2h1v1h-1zM17 2h1v1h-1zM22 2h1v1h-1zM24 2h1v1h-1zM25 2h1v1h-1zM26 2h1v1h-1zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM10 3h1v1h-1zM12 3h1v1h-1zM15 3h1v1h-1zM17 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h1v1h-1zM25 3h1v1h-1zM26 3h1v1h-1zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM11 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM18 4h1v1h-1zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h1v1h-1zM25 4h1v1h-1zM26 4h1v1h-1zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM10 5h1v1h-1zM12 5h1v1h-1zM13 5h1v1h-1zM14 5h1v1h-1zM16 5h1v1h-1zM17 5h1v1h-1zM18 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM23 6h1v1h-1zM24 6h1v1h-1zM25 6h1v1h-1zM26 6h1v1h-1zM27 6h1v1h-1zM28 6h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM19 7h1v1h-1zM0 8h1v1h-1zM2 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM10 8h1v1h-1zM11 8h1v1h-1zM13 8h1v1h-1zM16 8h1v1h-1zM17 8h1v1h-1zM19 8h1v1h-1zM23 8h1v1h-1zM26 8h1v1h-1zM28 8h1v1h-1zM1 9h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM11 9h1v1h-1zM12 9h1v1h-1zM15 9h1v1h-1zM16 9h1v1h-1zM18 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM21 9h1v1h-1zM22 9h1v1h-1zM23 9h1v1h-1zM27 9h1v1h-1zM28 9h1v1h-1zM0 10h1v1h-1zM1 10h1v1h-1zM3 10h1v1h-1zM4 10h1v1h-1zM6 10h1v1h-1zM8 10h1v1h-1zM13 10h1v1h-1zM14 10h1v1h-1zM15 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM19 10h1v1h-1zM22 10h1v1h-1zM23 10h1v1h-1zM24 10h1v1h-1zM25 10h1v1h-1zM26 10h1v1h-1zM28 10h1v1h-1zM3 11h1v1h-1zM5 11h1v1h-1zM7 11h1v1h-1zM8 11h1v1h-1zM9 11h1v1h-1zM11 11h1v1h-1zM12 11h1v1h-1zM14 11h1v1h-1zM16 11h1v1h-1zM20 11h1v1h-1zM21 11h1v1h-1zM24 11h1v1h-1zM25 11h1v1h-1zM0 12h1v1h-1zM3 12h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM8 12h1v1h-1zM9 12h1v1h-1zM11 12h1v1h-1zM13 12h1v1h-1zM14 12h1v1h-1zM16 12h1v1h-1zM20 12h1v1h-1zM22 12h1v1h-1zM23 12h1v1h-1zM28 12h1v1h-1zM0 13h1v1h-1zM1 13h1v1h-1zM2 13h1v1h-1zM4 13h1v1h-1zM7 13h1v1h-1zM8 13h1v1h-1zM10 13h1v1h-1zM11 13h1v1h-1zM13 13h1v1h-1zM14 13h1v1h-1zM15 13h1v1h-1zM16 13h1v1h-1zM17 13h1v1h-1zM20 13h1v1h-1zM22 13h1v1h-1zM23 13h1v1h-1zM27 13h1v1h-1zM28 13h1v1h-1zM1 14h1v1h-1zM2 14h1v1h-1zM3 14h1v1h-1zM4 14h1v1h-1zM5 14h1v1h-1zM6 14h1v1h-1zM7 14h1v1h-1zM8 14h1v1h-1zM9 14h1v1h-1zM12 14h1v1h-1zM15 14h1v1h-1zM19 14h1v1h-1zM21 14h1v1h-1zM22 14h1v1h-1zM23 14h1v1h-1zM24 14h1v1h-1zM28 14h1v1h-1zM0 15h1v1h-1zM1 15h1v1h-1zM4 15h1v1h-1zM9 15h1v1h-1zM13 15h1v1h-1zM15 15h1v1h-1zM16 15h1v1h-1zM18 15h1v1h-1zM19 15h1v1h-1zM20 15h1v1h-1zM22 15h1v1h-1zM23 15h1v1h-1zM3 16h1v1h-1zM4 16h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM7 16h1v1h-1zM8 16h1v1h-1zM9 16h1v1h-1zM11 16h1v1h-1zM12 16h1v1h-1zM13 16h1v1h-1zM15 16h1v1h-1zM16 16h1v1h-1zM20 16h1v1h-1zM21 16h1v1h-1zM22 16h1v1h-1zM28 16h1v1h-1zM1 17h1v1h-1zM2 17h1v1h-1zM3 17h1v1h-1zM4 17h1v1h-1zM5 17h1v1h-1zM11 17h1v1h-1zM12 17h1v1h-1zM15 17h1v1h-1zM16 17h1v1h-1zM19 17h1v1h-1zM22 17h1v1h-1zM23 17h1v1h-1zM26 17h1v1h-1zM27 17h1v1h-1zM28 17h1v1h-1zM0 18h1v1h-1zM1 18h1v1h-1zM2 18h1v1h-1zM6 18h1v1h-1zM7 18h1v1h-1zM9 18h1v1h-1zM10 18h1v1h-1zM12 18h1v1h-1zM13 18h1v1h-1zM14 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM18 18h1v1h-1zM19 18h1v1h-1zM24 18h1v1h-1zM25 18h1v1h-1zM28 18h1v1h-1zM2 19h1v1h-1zM3 19h1v1h-1zM5 19h1v1h-1zM8 19h1v1h-1zM9 19h1v1h-1zM11 19h1v1h-1zM12 19h1v1h-1zM14 19h1v1h-1zM18 19h1v1h-1zM20 19h1v1h-1zM22 19h1v1h-1zM24 19h1v1h-1zM0 20h1v1h-1zM1 20h1v1h-1zM2 20h1v1h-1zM3 20h1v1h-1zM6 20h1v1h-1zM7 20h1v1h-1zM9 20h1v1h-1zM10 20h1v1h-1zM11 20h1v1h-1zM13 20h1v1h-1zM14 20h1v1h-1zM15 20h1v1h-1zM20 20h1v1h-1zM21 20h1v1h-1zM22 20h1v1h-1zM23 20h1v1h-1zM24 20h1v1h-1zM25 20h1v1h-1zM27 20h1v1h-1zM8 21h1v1h-1zM13 21h1v1h-1zM14 21h1v1h-1zM15 21h1v1h-1zM16 21h1v1h-1zM17 21h1v1h-1zM20 21h1v1h-1zM24 21h1v1h-1zM25 21h1v1h-1zM26 21h1v1h-1zM28 21h1v1h-1zM0 22h1v1h-1zM1 22h1v1h-1zM2 22h1v1h-1zM3 22h1v1h-1zM4 22h1v1h-1zM5 22h1v1h-1zM6 22h1v1h-1zM8 22h1v1h-1zM9 22h1v1h-1zM11 22h1v1h-1zM12 22h1v1h-1zM15 22h1v1h-1zM18 22h1v1h-1zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM28 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h1v1h-1zM10 23h1v1h-1zM13 23h1v1h-1zM15 23h1v1h-1zM16 23h1v1h-1zM18 23h1v1h-1zM19 23h1v1h-1zM20 23h1v1h-1zM24 23h1v1h-1zM27 23h1v1h-1zM0 24h1v1h-1zM2 24h1v1h-1zM3 24h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM10 24h1v1h-1zM13 24h1v1h-1zM16 24h1v1h-1zM18 24h1v1h-1zM19 24h1v1h-1zM20 24h1v1h-1zM21 24h1v1h-1zM22 24h1v1h-1zM23 24h1v1h-1zM24 24h1v1h-1zM25 24h1v1h-1zM28 24h1v1h-1zM0 25h1v1h-1zM2 25h1v1h-1zM3 25h1v1h-1zM4 25h1v1h-1zM6 25h1v1h-1zM10 25h1v1h-1zM13 25h1v1h-1zM15 25h1v1h-1zM16 25h1v1h-1zM17 25h1v1h-1zM19 25h1v1h-1zM20 25h1v1h-1zM21 25h1v1h-1zM24 25h1v1h-1zM25 25h1v1h-1zM26 25h1v1h-1zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h1v1h-1zM3 26h1v1h-1zM4 26h1v1h-1zM6 26h1v1h-1zM8 26h1v1h-1zM10 26h1v1h-1zM13 26h1v1h-1zM15 26h1v1h-1zM16 26h1v1h-1zM21 26h1v1h-1zM24 26h1v1h-1zM27 26h1v1h-1zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM11 27h1v1h-1zM12 27h1v1h-1zM16 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM23 27h1v1h-1zM24 27h1v1h-1zM25 27h1v1h-1zM0 28h1v1h-1zM1 28h1v1h-1zM2 28h1v1h-1zM3 28h1v1h-1zM4 28h1v1h-1zM5 28h1v1h-1zM6 28h1v1h-1zM8 28h1v1h-1zM10 28h1v1h-1zM12 28h1v1h-1zM13 28h1v1h-1zM15 28h1v1h-1zM20 28h1v1h-1zM24 28h1v1h-1zM25 28h1v1h-1zM28 28h1v1h-1z",
};
