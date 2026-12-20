export type PostCategory = "Roads" | "Garbage" | "Water" | "Streetlights";
export type PostStatus = "open" | "in_progress" | "verified" | "resolved";

export type CivicPost = {
  id: string;
  title: string;
  description: string;
  category: PostCategory;
  status: PostStatus;
  urgent: boolean;
  verified: boolean;
  author: {
    name: string;
    username: string;
    initials: string;
    tint: string;
  };
  timeAgo: string;
  createdAt: string;
  images: string[];
  location: {
    name: string;
    area: string;
    lat: number;
    lng: number;
    distanceKm: number;
  };
  upvotes: number;
  confirms: number;
  comments: number;
};

export const POSTS: CivicPost[] = [
  {
    id: "pothole-100ft-road",
    title: "Deep pothole near 100 Ft Road signal",
    description:
      "A large water-filled pothole has opened up right before the signal, forcing two-wheelers to swerve into traffic during peak hours.",
    category: "Roads",
    status: "in_progress",
    urgent: true,
    verified: true,
    author: {
      name: "Aarav Mehta",
      username: "aarav.mehta",
      initials: "AM",
      tint: "bg-slate-800",
    },
    timeAgo: "2h ago",
    createdAt: "Today, 8:42 AM",
    images: [
      "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=1200&q=70",
      "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=1200&q=70",
    ],
    location: {
      name: "100 Ft Road Signal, Indiranagar",
      area: "Indiranagar, Bengaluru",
      lat: 12.9784,
      lng: 77.6408,
      distanceKm: 0.8,
    },
    upvotes: 48,
    confirms: 21,
    comments: 9,
  },
  {
    id: "garbage-indiranagar-market",
    title: "Overflowing garbage bins at market entrance",
    description:
      "Waste has not been cleared for three days. Bins are overflowing onto the footpath and creating a strong smell near the vegetable stalls.",
    category: "Garbage",
    status: "verified",
    urgent: true,
    verified: true,
    author: {
      name: "Priya Nair",
      username: "priya.nair",
      initials: "PN",
      tint: "bg-emerald-700",
    },
    timeAgo: "4h ago",
    createdAt: "Today, 6:15 AM",
    images: [
      "https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=1200&q=70",
      "https://images.unsplash.com/photo-1526951521990-620dc14c214b?auto=format&fit=crop&w=1200&q=70",
    ],
    location: {
      name: "Indiranagar Market Entrance",
      area: "Indiranagar, Bengaluru",
      lat: 12.9719,
      lng: 77.6412,
      distanceKm: 1.1,
    },
    upvotes: 36,
    confirms: 18,
    comments: 6,
  },
  {
    id: "water-leak-12th-main",
    title: "Water pipeline leaking on 12th Main",
    description:
      "Clean drinking water has been leaking continuously from a cracked pipeline for over a day. The road edge is starting to erode.",
    category: "Water",
    status: "open",
    urgent: false,
    verified: false,
    author: {
      name: "Rohan Iyer",
      username: "rohan.iyer",
      initials: "RI",
      tint: "bg-sky-800",
    },
    timeAgo: "5h ago",
    createdAt: "Today, 5:05 AM",
    images: [
      "https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=1200&q=70",
    ],
    location: {
      name: "12th Main Road, HAL 2nd Stage",
      area: "Indiranagar, Bengaluru",
      lat: 12.9698,
      lng: 77.6365,
      distanceKm: 1.4,
    },
    upvotes: 27,
    confirms: 9,
    comments: 4,
  },
  {
    id: "streetlight-koramangala-block",
    title: "Streetlight off in Koramangala 5th Block",
    description:
      "Three consecutive streetlights are not working, leaving the pedestrian stretch near the park completely dark after 7 PM.",
    category: "Streetlights",
    status: "open",
    urgent: false,
    verified: true,
    author: {
      name: "Sneha Rao",
      username: "sneha.rao",
      initials: "SR",
      tint: "bg-amber-700",
    },
    timeAgo: "Yesterday",
    createdAt: "Yesterday, 9:20 PM",
    images: [
      "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=70",
      "https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1200&q=70",
    ],
    location: {
      name: "80 Ft Road, Koramangala 5th Block",
      area: "Koramangala, Bengaluru",
      lat: 12.9352,
      lng: 77.6245,
      distanceKm: 2.6,
    },
    upvotes: 19,
    confirms: 12,
    comments: 3,
  },
  {
    id: "footpath-metro-station",
    title: "Broken footpath slab near Metro station",
    description:
      "A footpath slab caved in near the metro exit. Pedestrians, including school children, have to step onto the road to pass.",
    category: "Roads",
    status: "resolved",
    urgent: false,
    verified: true,
    author: {
      name: "Kabir Shah",
      username: "kabir.shah",
      initials: "KS",
      tint: "bg-slate-700",
    },
    timeAgo: "2d ago",
    createdAt: "18 Dec, 11:10 AM",
    images: [
      "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1200&q=70",
    ],
    location: {
      name: "Indiranagar Metro Exit B",
      area: "Indiranagar, Bengaluru",
      lat: 12.9783,
      lng: 77.6385,
      distanceKm: 3.1,
    },
    upvotes: 64,
    confirms: 33,
    comments: 14,
  },
  {
    id: "illegal-dumping-park",
    title: "Construction debris dumped near park gate",
    description:
      "Truckloads of construction debris have been dumped beside the park entrance, blocking the walking path used by morning walkers.",
    category: "Garbage",
    status: "resolved",
    urgent: false,
    verified: true,
    author: {
      name: "Meera Das",
      username: "meera.das",
      initials: "MD",
      tint: "bg-emerald-800",
    },
    timeAgo: "3d ago",
    createdAt: "17 Dec, 4:45 PM",
    images: [
      "https://images.unsplash.com/photo-1604187351574-c75ca79f5807?auto=format&fit=crop&w=1200&q=70",
    ],
    location: {
      name: "Dominic Park Gate, Jogupalya",
      area: "Jogupalya, Bengaluru",
      lat: 12.9654,
      lng: 77.642,
      distanceKm: 3.8,
    },
    upvotes: 52,
    confirms: 26,
    comments: 8,
  },
];

export function getPostById(id: string) {
  return POSTS.find((post) => post.id === id);
}
