type PublishStatus = "draft" | "published" | "unpublished";

interface PublishActionsProps {
  onChange: (status: PublishStatus) => void;
  onSave: () => void;
}

export default function PublishActions({
  onChange,
  onSave,
}: PublishActionsProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        onClick={() => {
          onChange("draft");
          onSave();
        }}
        className="rounded-lg border px-4 py-text-sm font-medium"
      >
        Save Draft
      </button>

      <button
        type="button"
        onClick={() => {
          onChange("published");
          onSave();
        }}
        className="rounded-lg bg-green-600 px-4 py-text-sm font-medium text-white"
      >
        Publish
      </button>

      <button
        type="button"
        onClick={() => {
          onChange("unpublished");
          onSave();
        }}
        className="rounded-lg bg-gray-700 px-4 py-text-sm font-medium text-white"
      >
        Unpublish
      </button>
    </div>
  );
}
