export const searchRadii = [500, 1000, 2000, 3000, 5000, 10000];

export function getDefaultRadius(userId: string) {
  try {
    const value = Number(localStorage.getItem(`fynd-radius:${userId}`));
    return searchRadii.includes(value) ? value : 2000;
  } catch {
    return 2000;
  }
}

export function saveDefaultRadius(userId: string, radius: number) {
  localStorage.setItem(`fynd-radius:${userId}`, String(radius));
}
