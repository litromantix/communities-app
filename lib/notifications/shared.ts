export type NotificationKind = "announcement"|"event_created"|"event_updated"|"event_cancelled"|"event_note"|"event_reply"|"community_request"|"community_review"|"admin_removal_review";
export type AppNotification = {
  id:string;kind:NotificationKind;community_id:string;event_id:string|null;announcement_id:string|null;
  created_at:string;read_at:string|null;community_name:string;
};
export const notificationCopy:Record<NotificationKind,{title:string;description:string}> = {
  announcement:{title:"New announcement",description:"There's a new update for community members."},
  event_created:{title:"New community event",description:"See the plans and let others know if you're going."},
  event_updated:{title:"An event you're attending changed",description:"Check the latest time, location, and details."},
  event_cancelled:{title:"An event you're attending was cancelled",description:"Open the event for its current status."},
  event_note:{title:"A participant sent a note",description:"Open the event's Participant notes to read their question or preference."},
  event_reply:{title:"The organizer replied",description:"Open Your note & reply on the event to read the answer."},
  community_request:{title:"Community request needs review",description:"A new community request is waiting for a platform decision."},
  community_review:{title:"Your community request was reviewed",description:"Open the community request to see the decision."},
  admin_removal_review:{title:"Admin-removal review needed",description:"A community vote is awaiting a platform decision."},
};
export function notificationHref(item:AppNotification) {
  if(item.kind==="community_request")return "/admin";
  if(item.kind==="admin_removal_review")return "/admin#removal-reviews";
  const path=`/communities/${encodeURIComponent(item.community_id)}`;
  if(item.event_id)return `${path}?event=${encodeURIComponent(item.event_id)}#event-${encodeURIComponent(item.event_id)}`;
  return item.announcement_id?`${path}#announcement-${encodeURIComponent(item.announcement_id)}`:path;
}
