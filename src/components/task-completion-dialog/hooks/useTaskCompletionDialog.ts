import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStorage } from '../../../storage/useStorage';
import { logger } from '../../../utils/logger';
import { toError } from '../../../utils/errorMessage';

export function useTaskCompletionDialog(params: {
  isOpen: boolean;
  chainId: string;
  isDurationless: boolean;
  initialDescription?: string;
  onComplete: (description: string, notes?: string) => void;
  onCompleteAndContinue?: (description: string, notes?: string) => void;
  onCancel: () => void;
}) {
  const {
    isOpen,
    chainId,
    initialDescription = '',
    onComplete,
    onCompleteAndContinue,
    onCancel,
  } = params;

  const [description, setDescription] = useState(initialDescription);
  const [notes, setNotes] = useState('');
  const [isNotesVisible, setIsNotesVisible] = useState(false);
  const [recentDescriptionsState, setRecentDescriptionsState] = useState<{
    chainId: string;
    descriptions: string[];
  }>({ chainId: '', descriptions: [] });
  const [showQuickFill, setShowQuickFill] = useState(false);

  const descriptionInputRef = useRef<HTMLInputElement>(null);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);

  const storage = useStorage();

  useEffect(() => {
    if (isOpen && initialDescription) {
      setDescription((prev) => (prev.trim() ? prev : initialDescription));
    }
  }, [isOpen, initialDescription]);

  useEffect(() => {
    if (!isOpen || !chainId) return;

    let isActive = true;
    const loadRecentDescriptions = async () => {
      try {
        const history = await storage.getCompletionHistory();
        const chainHistory = history
          .filter(
            (h) => h.chainId === chainId && h.wasSuccessful && h.description,
          )
          .sort(
            (a, b) =>
              new Date(b.completedAt).getTime() -
              new Date(a.completedAt).getTime(),
          );

        const descriptions = chainHistory
          .map((h) => h.description!)
          .filter(Boolean);
        const uniqueDescriptions = Array.from(new Set(descriptions)).slice(
          0,
          5,
        );
        if (isActive) {
          setRecentDescriptionsState({
            chainId,
            descriptions: uniqueDescriptions,
          });
        }
      } catch (error) {
        logger.error(
          'TASK_COMPLETION',
          'Failed to load recent descriptions',
          { chainId },
          toError(error),
        );
      }
    };

    void loadRecentDescriptions();
    return () => {
      isActive = false;
    };
  }, [isOpen, chainId, storage]);

  const recentDescriptions = useMemo(
    () =>
      isOpen && recentDescriptionsState.chainId === chainId
        ? recentDescriptionsState.descriptions
        : [],
    [chainId, isOpen, recentDescriptionsState],
  );

  const sanitizeInput = useCallback((input: string): string => {
    return input
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;')
      .trim();
  }, []);

  const resetForm = useCallback(() => {
    setDescription('');
    setNotes('');
    setIsNotesVisible(false);
    setShowQuickFill(false);
  }, []);

  const handleSubmit = useCallback(() => {
    const sanitizedDescription = sanitizeInput(description);
    const sanitizedNotes = notes.trim() ? sanitizeInput(notes) : undefined;

    onComplete(sanitizedDescription || '', sanitizedNotes);
    resetForm();
  }, [description, notes, onComplete, resetForm, sanitizeInput]);

  const handleSubmitAndContinue = useCallback(() => {
    if (!onCompleteAndContinue) return;

    const sanitizedDescription = sanitizeInput(description);
    const sanitizedNotes = notes.trim() ? sanitizeInput(notes) : undefined;

    onCompleteAndContinue(sanitizedDescription || '', sanitizedNotes);
    resetForm();
  }, [description, notes, onCompleteAndContinue, resetForm, sanitizeInput]);

  useEffect(() => {
    if (!isOpen || !onCompleteAndContinue) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Enter' &&
        event.shiftKey &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        handleSubmitAndContinue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSubmitAndContinue, isOpen, onCompleteAndContinue]);

  const handleCancel = useCallback(() => {
    onCancel();
  }, [onCancel]);

  const showNotes = useCallback(() => {
    setIsNotesVisible(true);
    window.setTimeout(() => {
      notesTextareaRef.current?.focus();
    }, 100);
  }, []);

  const toggleQuickFill = useCallback(() => {
    setShowQuickFill((prev) => !prev);
  }, []);

  const handleQuickFill = useCallback((desc: string) => {
    setDescription(desc);
    setShowQuickFill(false);
    descriptionInputRef.current?.focus();
  }, []);

  const handleDescriptionKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Tab') {
        event.preventDefault();
        if (event.shiftKey) {
          setShowQuickFill((prev) => !prev);
        } else {
          if (description.trim()) {
            showNotes();
          } else if (recentDescriptions.length > 0) {
            setDescription(recentDescriptions[0]);
          }
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (event.shiftKey && (event.metaKey || event.ctrlKey)) {
          handleSubmitAndContinue();
        } else {
          handleSubmit();
        }
      }
    },
    [
      description,
      handleSubmit,
      handleSubmitAndContinue,
      recentDescriptions,
      showNotes,
    ],
  );

  const handleNotesKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (
        event.key === 'Enter' &&
        event.shiftKey &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        handleSubmitAndContinue();
      } else if (event.key === 'Enter' && event.ctrlKey) {
        event.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit, handleSubmitAndContinue],
  );

  return {
    description,
    setDescription,
    notes,
    setNotes,
    isNotesVisible,
    setIsNotesVisible,
    recentDescriptions,
    showQuickFill,
    setShowQuickFill,
    descriptionInputRef,
    notesTextareaRef,
    handleSubmit,
    handleSubmitAndContinue,
    handleCancel,
    showNotes,
    toggleQuickFill,
    handleQuickFill,
    handleDescriptionKeyDown,
    handleNotesKeyDown,
  };
}
