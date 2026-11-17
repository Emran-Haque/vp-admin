import Link from "next/link";
import { ArrowRight, ClipboardList, BookOpen, Book, Package, PanelsTopLeft, type LucideIcon } from "lucide-react";
import SectionHeader from "./section-header";

type Module = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  iconWrap: string;
  iconColor: string;
};

const modules: Module[] = [
  {
    title: "MCQ পরীক্ষা",
    description: "পরীক্ষার তালিকা ও পরিচালনা",
    href: "/mcq",
    icon: ClipboardList,
    iconWrap: "bg-cyan-500/10",
    iconColor: "text-cyan-500",
  },
  {
    title: "কোর্স",
    description: "ভিডিও, ফাইল, কুইজসহ",
    href: "/courses",
    icon: BookOpen,
    iconWrap: "bg-violet-500/10",
    iconColor: "text-violet-500",
  },
  {
    title: "বই",
    description: "স্টক পরিচালনা",
    href: "/books",
    icon: Book,
    iconWrap: "bg-emerald-500/10",
    iconColor: "text-emerald-500",
  },
  {
    title: "ভিউ ম্যানেজমেন্ট",
    description: "ব্যানার ও ওয়েবসাইটের দৃশ্যমান অংশ",
    href: "/view-management",
    icon: PanelsTopLeft,
    iconWrap: "bg-sky-500/10",
    iconColor: "text-sky-400",
  },
  {
    title: "অর্ডার",
    description: "স্ট্যাটাস আপডেট",
    href: "/books",
    icon: Package,
    iconWrap: "bg-amber-500/10",
    iconColor: "text-amber-500",
  },
];

export default function ManagementModules() {
  return (
    <section>
      <SectionHeader title="ম্যানেজমেন্ট মডিউল" description="বিদ্যমান কন্টেন্ট দেখুন ও এডিট করুন" />

      {/* Two-up grid on phones; the whole card is the link so it's easy to tap. */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        {modules.map(({ title, description, href, icon: Icon, iconWrap, iconColor }) => (
          <Link
            key={title}
            href={href}
            className="flex min-w-0 flex-col rounded-lg border border-slate-800 bg-slate-900 p-3 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)] transition-colors hover:border-slate-700 sm:p-5"
          >
            <span className={`flex size-10 items-center justify-center rounded-xl sm:size-12 sm:rounded-2xl ${iconWrap}`}>
              <Icon className={`size-5 sm:size-7 ${iconColor}`} strokeWidth={2} />
            </span>
            <p className="mt-3 text-sm font-bold leading-5 text-blue-50 sm:mt-4 sm:text-lg sm:leading-7">{title}</p>
            <p className="mt-1 line-clamp-2 text-xs text-slate-400 sm:text-sm">{description}</p>
            <span className={`mt-auto flex items-center gap-1.5 pt-3 text-xs font-medium sm:pt-4 sm:text-sm ${iconColor}`}>
              খুলুন
              <ArrowRight size={14} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
