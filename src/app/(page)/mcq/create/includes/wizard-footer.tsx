import Link from "next/link";
import { Save, ArrowRight, Check } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { Loader } from "@/components/loaders";

type Props = {
  step: 1 | 2 | 3;
  published: boolean;
  isPublishing: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
};

export default function WizardFooter({ step, published, isPublishing, onPrev, onNext, onSaveDraft, onPublish }: Props) {
  const { hasPermission } = usePermissions();
  const canPublish = hasPermission(
    "can_create_exam",
    "can_add_exam_questions",
    "can_publish_exam",
    "can_publish_result"
  );

  if (published) return null;

  return (
    <div className="flex items-center justify-between pt-7">
      {step === 1 ? (
        <Link
          href="/mcq"
          className="cursor-pointer rounded-2xl border border-white/10 bg-white/5 px-6 py-3 text-base font-semibold text-blue-50 transition-colors duration-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          ক্যানসেল
        </Link>
      ) : (
        <button
          type="button"
          onClick={onPrev}
          disabled={isPublishing}
          className="cursor-pointer rounded-2xl border border-white/10 bg-white/5 px-6 py-3 text-base font-semibold text-blue-50 transition-colors duration-200 hover:bg-white/10"
        >
          আগের ধাপ
        </button>
      )}

      <div className="flex items-center gap-3">
        {step === 3 && <button
          type="button"
          onClick={onSaveDraft}
          disabled={isPublishing}
          className="flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-6 py-3 text-base font-semibold text-blue-50 transition-colors duration-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save size={16} />
          ড্রাফট সেভ
        </button>}

        {step < 3 ? (
          <button
            type="button"
            onClick={onNext}
            disabled={isPublishing}
            className="flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 px-6 py-3 text-lg font-semibold text-white shadow-[0px_0px_40px_-10px_rgba(0,229,200,0.50)] transition-all duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            পরের ধাপ
            <ArrowRight size={16} />
          </button>
        ) : (
          canPublish && (
            <button
              type="button"
              onClick={onPublish}
              disabled={isPublishing}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 px-6 py-3 text-lg font-semibold text-white shadow-[0px_0px_40px_-10px_rgba(0,229,200,0.50)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPublishing ? <Loader className="size-4 border-white/30 border-t-white" /> : <Check size={16} />}
              {isPublishing ? "সেভ হচ্ছে…" : "পরীক্ষা পাবলিশ করুন"}
            </button>
          )
        )}
      </div>
    </div>
  );
}
