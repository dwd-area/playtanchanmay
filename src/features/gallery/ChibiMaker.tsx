import { Modal } from '@/components/common/Modal';
import { SelfieEditor } from '@/features/avatar/SelfieEditor';
import { useT } from '@/i18n';

interface Props {
  onClose: () => void;
  /** The finished drawing as a JPEG file, ready to be uploaded like any other photo. */
  onDone: (file: File) => void;
}

/** Turn a photo into a chibi drawing (free AI) and add it to the gallery. */
export function ChibiMaker({ onClose, onDone }: Props) {
  const { t } = useT();
  return (
    <Modal title={t('gallery.chibiTitle')} onClose={onClose}>
      <SelfieEditor
        variant="gallery"
        busy={false}
        onSave={(canvas) =>
          canvas.toBlob(
            (blob) => {
              if (!blob) return;
              onDone(new File([blob], `chibi-${Date.now()}.jpg`, { type: 'image/jpeg' }));
              onClose();
            },
            'image/jpeg',
            0.9
          )
        }
      />
    </Modal>
  );
}
