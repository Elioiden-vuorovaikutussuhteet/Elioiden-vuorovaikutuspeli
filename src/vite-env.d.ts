declare const __BUILD_DATE__: string;

interface Window {
  __BUILD_DATE__: string;
  spawnRandomEvent?: () => void;
  gazelle?: () => void;
  deleteOne?: (id: string) => void;
  lightning?: () => void;
  squirrel?: () => void;
}