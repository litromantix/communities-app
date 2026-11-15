export const ANNOUNCEMENT_TITLE_MAX = 120;
export const ANNOUNCEMENT_BODY_MAX = 5000;

export type Announcement = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  updated_at: string | null;
  author: { full_name: string } | null;
};

export function validateAnnouncement(title: string, body: string): string | null {
  if (title.length < 3 || title.length > ANNOUNCEMENT_TITLE_MAX) {
    return `Title must be between 3 and ${ANNOUNCEMENT_TITLE_MAX} characters.`;
  }
  if (!body || body.length > ANNOUNCEMENT_BODY_MAX) {
    return `Message must be between 1 and ${ANNOUNCEMENT_BODY_MAX} characters.`;
  }
  return null;
}
