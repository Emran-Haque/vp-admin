import {
  LayoutGrid,
  Users,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Bell,
  BarChart2,
  MessageSquare,
  Package,
  ReceiptText,
  // Wallet,
  GraduationCap,
  ShieldCheck,
  Star,
  HelpCircle,
  Share2,
  PanelsTopLeft,
  School,
  Tags,
  Gift,
  type LucideIcon,
} from "lucide-react";
import type { ModeratorPermissions } from "@/redux/api/moderatorsApi";

export type PermissionKey = keyof Omit<ModeratorPermissions, "user" | "granted">;

export type RouteGuard = {
  href: string;
  /** Moderators need this permission granted to see/access this route. Admins always have access. */
  permission?: PermissionKey | PermissionKey[];
  /** Optional exact/dynamic path matcher for routes that cannot be expressed by a prefix. */
  matches?: (pathname: string) => boolean;
  /** Only admins/super admins can see/access this route, regardless of moderator permissions. */
  adminOnly?: boolean;
};

export type NavItem = RouteGuard & {
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { label: "ড্যাশবোর্ড", href: "/home", icon: LayoutGrid, permission: "can_view_dashboard" },
  { label: "শিক্ষার্থী", href: "/students", icon: Users, permission: "can_view_students" },
  { label: "কোর্স", href: "/courses", icon: BookOpen, permission: "can_view_courses" },
  { label: "Unit Management", href: "/units", icon: Tags, adminOnly: true },
  { label: "অফলাইন ব্যাচ", href: "/offline-batches", icon: School, permission: "can_manage_offline_batches" },
  { label: "MCQ পরীক্ষা", href: "/mcq", icon: ClipboardList, permission: "can_view_exams" },
  { label: "পরীক্ষা ব্যাচ", href: "/exam-batches", icon: ClipboardCheck, permission: "can_manage_exam_batches" },
  { label: "ফ্রি পরীক্ষা", href: "/free-exams", icon: Gift, permission: ["can_manage_exam_batches", "can_view_exams"] },
  { label: "নোটিশ", href: "/notice", icon: Bell, permission: "can_manage_notices" },
  { label: "ফলাফল", href: "/results", icon: BarChart2, permission: "can_view_results" },
  { label: "অভিভাবক SMS", href: "/guardian-sms", icon: MessageSquare, permission: "can_send_guardian_sms" },
  { label: "বই", href: "/books", icon: Package, permission: "can_view_books" },
  { label: "অর্ডার", href: "/orders", icon: ReceiptText, permission: "can_view_orders" },
  // { label: "লেজার", href: "/ledger", icon: Wallet, permission: "can_view_orders" },
  { label: "শিক্ষক", href: "/teachers", icon: GraduationCap, permission: "can_manage_teachers" },
  { label: "মডারেটর", href: "/moderators", icon: ShieldCheck, adminOnly: true },
  { label: "রিভিউ", href: "/reviews", icon: Star, permission: "can_manage_reviews" },
  { label: "ভিউ ম্যানেজমেন্ট", href: "/view-management", icon: PanelsTopLeft, permission: "can_manage_home_content" },
  { label: "সোশ্যাল", href: "/social", icon: Share2, permission: "can_manage_home_content" },
  { label: "FAQ", href: "/faq", icon: HelpCircle, permission: "can_manage_faq" },
];
