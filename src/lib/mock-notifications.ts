export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  type: "leave" | "hiring" | "doc" | "system";
};

export const initialNotifications: NotificationItem[] = [
  {
    id: "n1",
    title: "Leave request pending",
    body: "Alex Morgan requested annual leave Apr 14–18.",
    time: "12m ago",
    read: false,
    type: "leave",
  },
  {
    id: "n2",
    title: "New applicant",
    body: "Jamie O'Brien applied for Product Designer.",
    time: "1h ago",
    read: false,
    type: "hiring",
  },
  {
    id: "n3",
    title: "Document signed",
    body: "Employment contract for Casey Kim is complete.",
    time: "Yesterday",
    read: true,
    type: "doc",
  },
  {
    id: "n4",
    title: "Probation review due",
    body: "60-day check-in for Riley Chen is due this week.",
    time: "2d ago",
    read: true,
    type: "system",
  },
];
