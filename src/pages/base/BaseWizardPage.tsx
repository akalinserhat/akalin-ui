/**
 * ============================================================================
 * BaseWizardPage
 * ============================================================================
 * Çok adımlı sihirbaz (Wizard) iş akışlarını tam sayfa düzeninde BasePage yapısı
 * kullanarak yöneten temel bileşendir.
 *
 * Sorumlulukları ve Yetenekleri:
 * - BasePage iskeletini kullanarak sayfa başlığı, geri/kapatma navigasyonu ve üst çubuğu yönetir.
 * - Çok adımlı WizardStep çocuk bileşenlerini sırasıyla stepper göstergesiyle sunar.
 * - "İleri" butonu her zaman aktif olup sonraki adıma geçmeden önce validation (onValidate / isValid) kontrollerini tetikler.
 * - Doğrulama başarısız olursa kullanıcı ilgili adımda tutulur ve hata bildirimleri gösterilir.
 * - Adımlar arası ileri, geri, iptal ve tamamlama (onFinish) eylemlerini kontrol eder.
 * - Aktif Aşama Hafızası (Step Preservation): Alt sayfalara ("Para Birimleri", "Vergi/KDV" vb.) 
 *   yönlenip geri gelindiğinde kullanıcının kaldığı adımı (location.state, sessionStorage veya props) 
 *   otomatik hatırlayarak geri yükler.
 * - i18n çok dilli desteği ve Material Design 3 tasarım token'ları ile tam uyumludur.
 *
 * ============================================================================
 * KLAVYE KISAYOLLARI VE SEKTÖR STANDARTLARI (KEYBOARD SHORTCUTS REFERENCE)
 * ============================================================================
 * Bu bölüm ileride oluşturulacak "Uygulama Kısayolları" yardım ekranı için
 * merkezi referans olarak da kullanılabilir (`WIZARD_KEYBOARD_SHORTCUTS`).
 *
 * 1. İleri / Sonraki Adım (Next Step):
 *    - macOS:
 *      • Cmd + Option + Sağ Ok  (Her alanda çalışır; metin girişleriyle çakışmaz)
 *      • Cmd + Sağ Ok           (Metin girişi dışındayken çalışır; metin içinde satır sonu davranışını korur)
 *      • Cmd + Enter            (Son adımda Tamamla, önceki adımlarda İleri tetikler)
 *    - Windows / Linux:
 *      • Alt + Sağ Ok           (Standart tarayıcı/uygulama ileri kısayolu; metin düzenlemeyle çakışmaz)
 *      • Ctrl + Alt + Sağ Ok    (Alternatif güvenli kombinasyon)
 *      • Ctrl + Enter           (Son adımda Tamamla, önceki adımlarda İleri tetikler)
 *
 * 2. Geri / Önceki Adım (Previous Step):
 *    - macOS:
 *      • Cmd + Option + Sol Ok  (Her alanda çalışır)
 *      • Cmd + Sol Ok           (Metin girişi dışındayken çalışır; metin içinde satır başı davranışını korur)
 *    - Windows / Linux:
 *      • Alt + Sol Ok           (Standart tarayıcı/uygulama geri kısayolu)
 *      • Ctrl + Alt + Sol Ok    (Alternatif güvenli kombinasyon)
 *
 * 3. Kaydet / Tamamla (Finish / Save):
 *    - macOS: Cmd + S  |  Windows / Linux: Ctrl + S
 *
 * Not: `Cmd + Sol/Sağ` (macOS) ve `Ctrl + Sol/Sağ` (Win/Linux) metin girişi (`input`, `textarea`)
 * içindeyken imleci satır başına/sonuna veya kelime atlatmaya yarar. Bu nedenle metin düzenleme
 * deneyimini bozmamak adına metin alanları içindeyken `Cmd + Sol/Sağ` yakalanmaz; onun yerine
 * `Cmd + Option + Sol/Sağ` veya `Cmd + Enter` kullanılır.
 * ============================================================================
 */
import React, {
    useState,
    ReactNode,
    isValidElement,
    Children,
    useEffect,
    useRef,
    useCallback,
    useMemo,
    useId
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BaseCardPageHeader, { BaseCardPageHeaderProps } from '../../components/card/BaseCardPageHeader';
import BackButton from '../../components/button/BackButton';
import { useHeaderApi } from '../../context/HeaderContext';
import { Check, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { updateDocumentTitle } from '../../utils/domUtils';
import NextButton from '../../components/button/NextButton';
import PrevButton from '../../components/button/PrevButton';
import FinishButton from '../../components/button/FinishButton';
import CancelButton from '../../components/button/CancelButton';
import BaseTab from '../../components/base/tab/BaseTab';
import ActionMenu, { ActionMenuItem, ActionMenuProps } from '../../components/menu/ActionMenu';

export { type ActionMenuItem, type ActionMenuProps };

/**
 * Uygulama genelindeki Kısayollar yardım ekranı tarafından doğrudan tüketilebilecek
 * BaseWizardPage klavye kısayol tanımları.
 */
export const WIZARD_KEYBOARD_SHORTCUTS = [
    {
        id: 'wizard_next',
        label: 'Sonraki Adım',
        mac: ['⌘ + ⌥ + →', '⌘ + → (metin dışında)', '⌘ + Enter'],
        windowsLinux: ['Alt + →', 'Ctrl + Alt + →', 'Ctrl + Enter']
    },
    {
        id: 'wizard_prev',
        label: 'Önceki Adım',
        mac: ['⌘ + ⌥ + ←', '⌘ + ← (metin dışında)'],
        windowsLinux: ['Alt + ←', 'Ctrl + Alt + ←']
    },
    {
        id: 'wizard_finish',
        label: 'Tamamla / Kaydet',
        mac: ['⌘ + S', '⌘ + Enter (son adımda)'],
        windowsLinux: ['Ctrl + S', 'Ctrl + Enter (son adımda)']
    }
] as const;

export interface WizardStepProps {
    id?: string;
    title: string;
    description?: string;
    badge?: ReactNode;
    icon?: ReactNode;
    children: ReactNode;
    isValid?: boolean; // Adımın geçerli olup olmadığını kontrol etmek için
    hasError?: boolean;
    errorCount?: number;
    onValidate?: () => boolean | Promise<boolean>; // İleri gitmeden önce çalıştırılacak doğrulama fonksiyonu
    actions?: ActionMenuItem[];
    extraDropdownActions?: ActionMenuItem[];
    footerSummary?: ReactNode;
    footerExtraActions?: ReactNode;
}

export const WizardStep: React.FC<WizardStepProps> = ({ children }) => {
    return <div className="wizard-step-content flex flex-col flex-1 w-full">{children}</div>;
};

export interface BaseWizardPageProps {
    id?: string;
    title: string;
    pageTitle?: string;
    recordTitle?: string;
    icon?: ReactNode;
    subtitle?: ReactNode;
    subtitleLeft?: ReactNode;
    subtitleRight?: ReactNode;
    headerExtra?: ReactNode;
    headerActions?: ReactNode;
    headerProps?: Partial<BaseCardPageHeaderProps>;
    // ActionMenu ve Başlık Aksiyonları
    actions?: ActionMenuItem[];
    actionMenuItems?: ActionMenuItem[];
    extraDropdownActions?: ActionMenuItem[];
    actionMenuProps?: Partial<ActionMenuProps>;
    actionMenuTrigger?: ReactNode;
    actionMenuDropdownHeader?: ReactNode;
    onActionMenuTriggerClick?: (e: React.MouseEvent) => void;
    customActionMenu?: ReactNode;
    hideActionMenu?: boolean;
    showBackButton?: boolean;
    className?: string;
    isOpen?: boolean;
    onClose?: () => void | Promise<void>;
    size?: 'md' | 'lg' | 'xl';
    onFinish: () => void | Promise<void>;
    children: ReactNode;
    finishText?: string;
    nextText?: string;
    prevText?: string;
    cancelText?: string;
    isFinishing?: boolean;
    asForm?: boolean;
    hideBreadcrumb?: boolean;
    onStepChange?: (stepIndex: number) => void;
    onBeforeStepChange?: (currentStepIndex: number, nextStepIndex: number) => boolean | Promise<boolean>;
    containerRef?: React.RefObject<HTMLDivElement>;

    // Sekme (Tab) Görünüm Modu (Düzenleme modu vb. için aşamaları Tab başlıkları olarak gösterir)
    asTabs?: boolean;
    isEditMode?: boolean;
    navigationMode?: 'wizard' | 'tabs';

    // Gelişmiş Sihirbaz Düzeni & Navigasyon
    stickyFooter?: boolean;
    allowFreeNavigation?: boolean;
    showFooterInTabMode?: boolean;
    hideCancelButton?: boolean;
    hidePrevOnFirstStep?: boolean;
    stepBanner?: ReactNode;
    footerSummary?: ReactNode;
    footerExtraActions?: ReactNode;
    disableKeyboardShortcut?: boolean;

    // Aktif Aşama / Adım Yönetimi & Hafıza (Step Preservation)
    activeStepIndex?: number;
    activeStepId?: string;
    initialStepIndex?: number;
    initialStepId?: string;
    persistStep?: boolean;
    storageKey?: string;
}

const toSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const resolveStepIndex = (
    target: any,
    stepList: React.ReactElement<WizardStepProps>[]
): number | null => {
    if (target === undefined || target === null || target === '' || !stepList || stepList.length === 0) {
        return null;
    }

    // 1. Doğrudan sayısal indeks (0, 1, 2...)
    if (typeof target === 'number' && target >= 0 && target < stepList.length) {
        return target;
    }

    // 2. String sayı ("0", "1", "2")
    if (typeof target === 'string' && /^\d+$/.test(target.trim())) {
        const num = parseInt(target.trim(), 10);
        if (num >= 0 && num < stepList.length) {
            return num;
        }
    }

    // 3. String eşleşmesi: ID, Title veya Slug
    if (typeof target === 'string') {
        const raw = target.trim();
        const lower = raw.toLowerCase();

        // 3.1. step.props.id ile birebir / case-insensitive eşleşme
        const idIdx = stepList.findIndex(s => s.props?.id && s.props.id.toLowerCase() === lower);
        if (idIdx !== -1) return idIdx;

        // 3.2. step.props.title ile eşleşme
        const titleIdx = stepList.findIndex(s => s.props?.title && s.props.title.toLowerCase() === lower);
        if (titleIdx !== -1) return titleIdx;

        // 3.3. Slug eşleşmesi (ör: "sektorelAyarlar" <=> "Sektörel Ayarlar")
        const targetSlug = toSlug(raw);
        if (targetSlug) {
            const slugIdx = stepList.findIndex(s => {
                const sIdSlug = s.props?.id ? toSlug(s.props.id) : '';
                const sTitleSlug = s.props?.title ? toSlug(s.props.title) : '';
                return (sIdSlug && sIdSlug === targetSlug) || (sTitleSlug && sTitleSlug === targetSlug);
            });
            if (slugIdx !== -1) return slugIdx;
        }
    }

    return null;
};

const BaseWizardPage: React.FC<BaseWizardPageProps> = ({
    id,
    title,
    pageTitle,
    recordTitle,
    icon,
    subtitle,
    subtitleLeft,
    subtitleRight,
    headerExtra,
    headerActions,
    headerProps,
    actions,
    actionMenuItems,
    extraDropdownActions,
    actionMenuProps,
    actionMenuTrigger,
    actionMenuDropdownHeader,
    onActionMenuTriggerClick,
    customActionMenu,
    hideActionMenu = false,
    showBackButton = true,
    className = '',
    isOpen = true,
    onClose,
    onFinish,
    children,
    finishText,
    nextText,
    prevText,
    cancelText,
    isFinishing = false,
    asForm = false,
    hideBreadcrumb = false,
    onStepChange,
    onBeforeStepChange,
    containerRef,
    asTabs = false,
    isEditMode = false,
    navigationMode,
    stickyFooter = false,
    allowFreeNavigation = false,
    showFooterInTabMode = false,
    hideCancelButton = false,
    hidePrevOnFirstStep = false,
    stepBanner,
    footerSummary,
    footerExtraActions,
    disableKeyboardShortcut = false,
    activeStepIndex,
    activeStepId,
    initialStepIndex,
    initialStepId,
    persistStep = true,
    storageKey
}) => {
    const { t } = useTranslation();
    const isTabMode = Boolean(asTabs || isEditMode || navigationMode === 'tabs');

    let location: any = null;
    try {
        location = useLocation();
    } catch {
        // Router context dışında render edilirse
    }

    let navigate: any = null;
    try {
        navigate = useNavigate();
    } catch {
        // Router context dışında render edilirse
    }

    useEffect(() => {
        updateDocumentTitle(pageTitle || title);
    }, [pageTitle, title]);

    const steps = Children.toArray(children).filter((child) => isValidElement(child)) as React.ReactElement<WizardStepProps>[];
    const totalSteps = steps.length;

    const mountPathRef = useRef<string>((location?.pathname || '').replace(/\/+$/, ''));
    const resolvedStorageKey = storageKey || (id ? `akalin_wizard_step_${id}` : (mountPathRef.current ? `akalin_wizard_step_${mountPathRef.current}` : null));

    const getStoredStep = useCallback((): number | null => {
        if (persistStep === false || !resolvedStorageKey) return null;
        try {
            const raw = sessionStorage.getItem(resolvedStorageKey);
            if (!raw) return null;

            try {
                const parsed = JSON.parse(raw);
                if (typeof parsed === 'number') {
                    return resolveStepIndex(parsed, steps);
                }
                if (parsed && typeof parsed === 'object') {
                    if (parsed.id !== undefined) {
                        const byId = resolveStepIndex(parsed.id, steps);
                        if (byId !== null) return byId;
                    }
                    if (parsed.index !== undefined) {
                        const byIndex = resolveStepIndex(parsed.index, steps);
                        if (byIndex !== null) return byIndex;
                    }
                }
            } catch {
                return resolveStepIndex(raw, steps);
            }
        } catch {
            // Storage erişim hatası
        }
        return null;
    }, [persistStep, resolvedStorageKey, steps]);

    const saveStepToStorage = useCallback((stepIdx: number) => {
        if (persistStep === false || !resolvedStorageKey) return;
        try {
            const stepItem = steps[stepIdx];
            const stepId = stepItem?.props?.id || null;
            sessionStorage.setItem(resolvedStorageKey, JSON.stringify({
                index: stepIdx,
                id: stepId,
                title: stepItem?.props?.title,
                timestamp: Date.now()
            }));
        } catch {
            // Ignore
        }
    }, [persistStep, resolvedStorageKey, steps]);

    const clearStepFromStorage = useCallback(() => {
        if (!resolvedStorageKey) return;
        try {
            sessionStorage.removeItem(resolvedStorageKey);
        } catch {
            // Ignore
        }
    }, [resolvedStorageKey]);

    const determineInitialStep = useCallback((): number => {
        // 0. Kontrollü prop'lar (her zaman en yüksek önceliklidir)
        if (activeStepIndex !== undefined) {
            const idx = resolveStepIndex(activeStepIndex, steps);
            if (idx !== null) return idx;
        }
        if (activeStepId !== undefined) {
            const idx = resolveStepIndex(activeStepId, steps);
            if (idx !== null) return idx;
        }

        // 1. Temiz / Sıfır Başlangıç Kontrolü (isNew, clean, resetStep)
        if (location?.state?.isNew || location?.state?.clean || location?.state?.resetStep) {
            clearStepFromStorage();
            return 0;
        }

        // 2. React Router location.state (alt sayfadan geri dönüş veya yönlendirme)
        if (location?.state) {
            const state = location.state;
            const stateCandidates = [
                state.activeStepIndex,
                state.stepIndex,
                state.step,
                state.activeStepId,
                state.activeTabId,
                state.tabId,
                state.currentStep
            ];
            for (const candidate of stateCandidates) {
                if (candidate !== undefined && candidate !== null) {
                    const idx = resolveStepIndex(candidate, steps);
                    if (idx !== null) return idx;
                }
            }
        }

        // 3. URL Query Parametreleri (?step=... veya ?tab=...)
        if (location?.search) {
            try {
                const searchParams = new URLSearchParams(location.search);
                const queryCandidates = [
                    searchParams.get('step'),
                    searchParams.get('stepIndex'),
                    searchParams.get('tab'),
                    searchParams.get('activeTab')
                ];
                for (const candidate of queryCandidates) {
                    if (candidate) {
                        const idx = resolveStepIndex(candidate, steps);
                        if (idx !== null) return idx;
                    }
                }
            } catch {
                // Ignore
            }
        }

        // 4. Session Storage (sayfalar arası hafıza)
        const stored = getStoredStep();
        if (stored !== null) {
            return stored;
        }

        // 5. Başlangıç prop'ları
        if (initialStepIndex !== undefined) {
            const idx = resolveStepIndex(initialStepIndex, steps);
            if (idx !== null) return idx;
        }
        if (initialStepId !== undefined) {
            const idx = resolveStepIndex(initialStepId, steps);
            if (idx !== null) return idx;
        }

        return 0;
    }, [activeStepIndex, activeStepId, location?.state, location?.search, getStoredStep, initialStepIndex, initialStepId, steps, clearStepFromStorage]);

    const [currentStepIndex, setCurrentStepIndex] = useState<number>(() => {
        return determineInitialStep();
    });
    const [isCancelling, setIsCancelling] = useState<boolean>(false);

    // Modal açılıp kapandığında (isOpen geçişlerinde) adım senkronizasyonu
    const prevIsOpenRef = useRef(isOpen);
    useEffect(() => {
        if (!prevIsOpenRef.current && isOpen) {
            const initial = determineInitialStep();
            setCurrentStepIndex(initial);
        } else if (prevIsOpenRef.current && !isOpen) {
            clearStepFromStorage();
        }
        prevIsOpenRef.current = isOpen;
    }, [isOpen, determineInitialStep, clearStepFromStorage]);

    // Sayfa ilk yüklendiğinde mevcut adımı hafızaya yaz
    useEffect(() => {
        if (isOpen) {
            saveStepToStorage(currentStepIndex);
        }
    }, []);

    // Sayfadan tamamen ayrıldığında (alt sayfalara değil, başka bir ana menü/rotaya gidildiğinde) hafızayı temizle
    const currentPathnameRef = useRef(location?.pathname || '');
    const clearStepFromStorageRef = useRef(clearStepFromStorage);
    clearStepFromStorageRef.current = clearStepFromStorage;
    useEffect(() => {
        currentPathnameRef.current = location?.pathname || '';
    }, [location?.pathname]);

    useEffect(() => {
        return () => {
            try {
                const currentPath = currentPathnameRef.current.replace(/\/+$/, '');
                const destinationPath = window.location.pathname.replace(/\/+$/, '');

                // Eğer gidilen adres mevcut sihirbazın aynı yolu veya bir alt sayfası DEĞİLSE
                // (örn: /firmalar/yeni -> /firmalar) hafızadaki adımı temizle.
                const isSamePath = Boolean(currentPath && destinationPath === currentPath);
                const isSubRoute = Boolean(currentPath && destinationPath.startsWith(currentPath + '/'));
                if (!isSubRoute && !isSamePath) {
                    clearStepFromStorageRef.current();
                }
            } catch (e) {
                // Ignore
            }
        };
    }, []);

    // location.state değiştiğinde (örneğin alt sayfadan geri dönüldüğünde veya isNew ile gelindiğinde) adımı güncelle
    // Sadece gerçek rota geçişlerinde (location.key değiştiğinde) 1 kez işletilir; iç adım değişimlerinde tekrarlanmaz.
    const lastProcessedLocationKeyRef = useRef<string | null>(location?.key || 'initial');
    useEffect(() => {
        const currentKey = location?.key || 'initial';
        if (currentKey === lastProcessedLocationKeyRef.current) {
            return;
        }
        lastProcessedLocationKeyRef.current = currentKey;

        if (location?.state) {
            if (location.state.isNew || location.state.clean || location.state.resetStep) {
                clearStepFromStorage();
                setCurrentStepIndex(0);
                if (onStepChange) onStepChange(0);
                return;
            }

            const state = location.state;
            const stateCandidates = [
                state.activeStepIndex,
                state.stepIndex,
                state.step,
                state.activeStepId,
                state.activeTabId,
                state.tabId,
                state.currentStep
            ];
            for (const candidate of stateCandidates) {
                if (candidate !== undefined && candidate !== null) {
                    const idx = resolveStepIndex(candidate, steps);
                    if (idx !== null) {
                        setCurrentStepIndex(idx);
                        saveStepToStorage(idx);
                        if (onStepChange) onStepChange(idx);
                        break;
                    }
                }
            }
        }
    }, [location?.key, location?.state, clearStepFromStorage, onStepChange, saveStepToStorage, steps]);

    // Kontrollü prop'lar değiştiğinde adımı güncelle
    const prevActiveIndexRef = useRef(activeStepIndex);
    const prevActiveIdRef = useRef(activeStepId);
    useEffect(() => {
        if (activeStepIndex !== undefined && activeStepIndex !== prevActiveIndexRef.current) {
            const idx = resolveStepIndex(activeStepIndex, steps);
            if (idx !== null && idx !== currentStepIndex) {
                setCurrentStepIndex(idx);
                saveStepToStorage(idx);
            }
        }
        prevActiveIndexRef.current = activeStepIndex;

        if (activeStepId !== undefined && activeStepId !== prevActiveIdRef.current) {
            const idx = resolveStepIndex(activeStepId, steps);
            if (idx !== null && idx !== currentStepIndex) {
                setCurrentStepIndex(idx);
                saveStepToStorage(idx);
            }
        }
        prevActiveIdRef.current = activeStepId;
    }, [activeStepIndex, activeStepId, steps, currentStepIndex, saveStepToStorage]);

    const changeStep = (newIndex: number) => {
        setCurrentStepIndex(newIndex);
        saveStepToStorage(newIndex);
        if (isTabMode && totalSteps > 1 && persistStep !== false) {
            try {
                const targetTabVal = String(steps[newIndex]?.props?.id ?? newIndex);
                const params = new URLSearchParams(location?.search || '');
                if (params.get('tab') !== targetTabVal) {
                    params.set('tab', targetTabVal);
                    navigate(
                        { pathname: location?.pathname || window.location.pathname, search: `?${params.toString()}` },
                        { replace: true, state: location?.state }
                    );
                }
            } catch {
                // Ignore
            }
        }
        if (onStepChange) {
            onStepChange(newIndex);
        }
    };

    const handleNext = async () => {
        const currentStep = steps[currentStepIndex];

        // 1. Adım seviyesinde onValidate fonksiyonu varsa çalıştır
        if (currentStep?.props?.onValidate) {
            const isValid = await currentStep.props.onValidate();
            if (!isValid) {
                return;
            }
        }

        // 2. Adım seviyesinde isValid prop kontrolü (eğer explicitly false ise ilerleme)
        if (currentStep?.props?.isValid === false) {
            return;
        }

        // 3. Genel onBeforeStepChange kuralı varsa çalıştır
        if (onBeforeStepChange) {
            const canProceed = await onBeforeStepChange(currentStepIndex, currentStepIndex + 1);
            if (!canProceed) {
                return;
            }
        }

        if (currentStepIndex < totalSteps - 1) {
            const nextIndex = currentStepIndex + 1;
            changeStep(nextIndex);
        }
    };

    const handleBack = () => {
        if (currentStepIndex > 0) {
            const prevIndex = currentStepIndex - 1;
            changeStep(prevIndex);
        }
    };

    const handleStepClick = async (targetIndex: number) => {
        if (targetIndex === currentStepIndex || isFinishing) return;

        const isForward = targetIndex > currentStepIndex;
        const canNavigate = isTabMode || allowFreeNavigation || !isForward;

        if (!canNavigate) return;

        if (!isTabMode && isForward) {
            for (let i = currentStepIndex; i < targetIndex; i++) {
                const stepToCheck = steps[i];
                if (stepToCheck?.props?.onValidate) {
                    const isValid = await stepToCheck.props.onValidate();
                    if (!isValid) return;
                }
                if (stepToCheck?.props?.isValid === false) {
                    return;
                }
            }
        }

        if (onBeforeStepChange) {
            const canProceed = await onBeforeStepChange(currentStepIndex, targetIndex);
            if (!canProceed) return;
        }
        changeStep(targetIndex);
    };

    const handleFinish = useCallback(async () => {
        if (isTabMode || allowFreeNavigation) {
            for (let i = 0; i < steps.length; i++) {
                const step = steps[i];
                if (step?.props?.onValidate) {
                    const isValid = await step.props.onValidate();
                    if (!isValid) {
                        changeStep(i);
                        return;
                    }
                }
                if (step?.props?.isValid === false) {
                    changeStep(i);
                    return;
                }
            }
        } else {
            const activeStep = steps[currentStepIndex];

            // Son adımda da onValidate kontrolü varsa çalıştır
            if (activeStep?.props?.onValidate) {
                const isValid = await activeStep.props.onValidate();
                if (!isValid) {
                    return;
                }
            }

            if (activeStep?.props?.isValid === false) {
                return;
            }
        }

        await onFinish();
        clearStepFromStorage();
    }, [isTabMode, allowFreeNavigation, steps, currentStepIndex, onFinish, clearStepFromStorage]);

    const handleCancel = useCallback(async () => {
        if (isCancelling || isFinishing) return;
        setIsCancelling(true);
        try {
            clearStepFromStorage();
            if (onClose) {
                await onClose();
            }
        } finally {
            setIsCancelling(false);
        }
    }, [clearStepFromStorage, onClose, isCancelling, isFinishing]);

    const searchHideId = useId();
    const { setHeader, clearHeader, setHeaderBreadcrumbOptions, setGlobalSearchHidden } = useHeaderApi() || {};

    useEffect(() => {
        if (!setGlobalSearchHidden) return;
        const isWizardOpen = isOpen !== false;
        setGlobalSearchHidden(searchHideId, isWizardOpen);
        return () => {
            setGlobalSearchHidden(searchHideId, false);
        };
    }, [searchHideId, isOpen, setGlobalSearchHidden]);
    const headerIdRef = useRef(`base-wizard-back-${Math.random().toString(36).substr(2, 9)}`);

    // Breadcrumb başlığını (recordTitle / title / pageTitle) otomatik senkronize et
    const effectiveRecordTitle = useMemo(() => {
        if (recordTitle && typeof recordTitle === 'string' && recordTitle.trim()) {
            return recordTitle.trim();
        }
        if (typeof title === 'string' && title.trim()) {
            return title.trim();
        }
        if (typeof pageTitle === 'string' && pageTitle.trim()) {
            return pageTitle.trim();
        }
        return undefined;
    }, [recordTitle, title, pageTitle]);

    useEffect(() => {
        if (hideBreadcrumb || !setHeaderBreadcrumbOptions || !effectiveRecordTitle) return;
        setHeaderBreadcrumbOptions({ recordTitle: effectiveRecordTitle });
        return () => {
            setHeaderBreadcrumbOptions(null);
        };
    }, [hideBreadcrumb, effectiveRecordTitle, setHeaderBreadcrumbOptions]);

    const wizardHandlersRef = useRef({
        handleNext,
        handleBack,
        handleFinish
    });
    wizardHandlersRef.current = { handleNext, handleBack, handleFinish };

    // Klavye kısayolları:
    // - Kaydet / Tamamla: Cmd+S (macOS) / Ctrl+S (Win/Linux)
    // - İleri / Tamamla: Cmd+Enter (macOS) / Ctrl+Enter (Win/Linux)
    // - İleri Adım: Cmd+Option+Sağ (macOS), Cmd+Sağ (metin dışı macOS), Alt+Sağ / Ctrl+Alt+Sağ (Win/Linux)
    // - Geri Adım: Cmd+Option+Sol (macOS), Cmd+Sol (metin dışı macOS), Alt+Sol / Ctrl+Alt+Sol (Win/Linux)
    useEffect(() => {
        if (disableKeyboardShortcut || isOpen === false) return;

        const isTextEditingElement = (el: EventTarget | null): boolean => {
            if (!(el instanceof HTMLElement)) return false;
            if (el.isContentEditable) return true;
            if (el.tagName === 'TEXTAREA') return true;
            if (el.tagName === 'INPUT') {
                const inputType = (el as HTMLInputElement).type?.toLowerCase() || 'text';
                return !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(inputType);
            }
            return false;
        };

        const isMacPlatform =
            typeof navigator !== 'undefined' &&
            /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');

        const onKeyDown = (e: KeyboardEvent) => {
            if (isFinishing || isCancelling) return;

            const keyLower = e.key.toLowerCase();

            // 1. Cmd+S / Ctrl+S -> Son adımda veya sekme modunda kaydet/tamamla
            if ((e.metaKey || e.ctrlKey) && !e.altKey && keyLower === 's') {
                e.preventDefault();
                if (isTabMode || currentStepIndex === totalSteps - 1) {
                    wizardHandlersRef.current.handleFinish();
                }
                return;
            }

            if (isTabMode) return;

            // 2. Cmd+Enter (macOS) / Ctrl+Enter (Win/Linux) -> İleri veya son adımda Tamamla
            if (e.key === 'Enter' && (isMacPlatform ? e.metaKey : e.ctrlKey) && !e.altKey && !e.shiftKey) {
                e.preventDefault();
                if (currentStepIndex < totalSteps - 1) {
                    wizardHandlersRef.current.handleNext();
                } else {
                    wizardHandlersRef.current.handleFinish();
                }
                return;
            }

            // 3. İleri / Geri Adım Kısayolları (Sağ / Sol Ok)
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;

            const editingText = isTextEditingElement(e.target);

            // macOS: Cmd+Option+Ok (her yerde) veya Cmd+Ok (metin girişi dışındayken)
            const isMacShortcut =
                isMacPlatform &&
                e.metaKey &&
                !e.ctrlKey &&
                !e.shiftKey &&
                (e.altKey || !editingText);

            // Windows / Linux (veya genel Alt+Ok / Ctrl+Alt+Ok):
            // Tarayıcı geçmişi geri/ileri davranışını ezerek sihirbaz adımları arasında gezinir.
            const isWinLinuxShortcut =
                !e.metaKey &&
                !e.shiftKey &&
                e.altKey &&
                (!isMacPlatform || e.ctrlKey);

            if (!isMacShortcut && !isWinLinuxShortcut) return;

            e.preventDefault();
            if (e.key === 'ArrowRight') {
                if (currentStepIndex < totalSteps - 1) {
                    wizardHandlersRef.current.handleNext();
                }
            } else if (e.key === 'ArrowLeft') {
                if (currentStepIndex > 0) {
                    wizardHandlersRef.current.handleBack();
                }
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [disableKeyboardShortcut, isOpen, isFinishing, isCancelling, isTabMode, currentStepIndex, totalSteps]);

    const handleBackClick = useCallback(async () => {
        if (onClose) {
            await handleCancel();
        } else if (navigate) {
            navigate(-1);
        } else if (window.history.state && window.history.state.idx > 0) {
            window.history.back();
        }
    }, [onClose, handleCancel, navigate]);

    const shouldShowBack = showBackButton !== false && (showBackButton === true || !!onClose);

    useEffect(() => {
        if (shouldShowBack && setHeader) {
            setHeader(
                headerIdRef.current,
                <BackButton
                    onClick={handleBackClick}
                    title={t('auto_geri_don', 'Geri Dön')}
                />
            );

            return () => {
                if (clearHeader) {
                    clearHeader(headerIdRef.current);
                }
            };
        }
    }, [shouldShowBack, handleBackClick, setHeader, clearHeader, t]);

    const currentStep = steps[currentStepIndex];

    // Başlık sağ tarafındaki ActionMenu öğelerini (sayfa geneli + aktif adım) birleştir
    const effectiveMenuActions = useMemo<ActionMenuItem[]>(() => {
        return [
            ...(actions || []),
            ...(actionMenuItems || []),
            ...(extraDropdownActions || []),
            ...(actionMenuProps?.actions || []),
            ...(actionMenuProps?.items || []),
            ...(currentStep?.props?.actions || []),
            ...(currentStep?.props?.extraDropdownActions || [])
        ];
    }, [
        actions,
        actionMenuItems,
        extraDropdownActions,
        actionMenuProps?.actions,
        actionMenuProps?.items,
        currentStep?.props?.actions,
        currentStep?.props?.extraDropdownActions
    ]);

    const visibleMenuActions = useMemo(() => {
        return effectiveMenuActions.filter(a => a && !a.hidden);
    }, [effectiveMenuActions]);

    const hasVisibleWizardActions = !hideActionMenu && (
        customActionMenu !== undefined ||
        visibleMenuActions.length > 0 ||
        Boolean(onActionMenuTriggerClick) ||
        Boolean(actionMenuProps?.onTriggerLabelClick) ||
        Boolean(actionMenuDropdownHeader) ||
        Boolean(actionMenuProps?.dropdownHeader) ||
        Boolean(actionMenuProps?.dropdownFooter)
    );

    const wizardActionMenu = hasVisibleWizardActions ? (
        customActionMenu !== undefined ? customActionMenu : (
            <ActionMenu
                showDefaultActionAsButton={true}
                hideIfEmpty={true}
                triggerLabel={actionMenuTrigger}
                onTriggerLabelClick={onActionMenuTriggerClick}
                dropdownHeader={actionMenuDropdownHeader}
                {...actionMenuProps}
                actions={effectiveMenuActions}
            />
        )
    ) : null;

    const finalHeaderExtra = useMemo(() => {
        const callerExtra = headerExtra || headerActions;
        if (callerExtra && wizardActionMenu) {
            return (
                <div className="flex items-center gap-8">
                    {callerExtra}
                    {wizardActionMenu}
                </div>
            );
        }
        return callerExtra || wizardActionMenu || undefined;
    }, [headerExtra, headerActions, wizardActionMenu]);

    const mergedHeaderProps = useMemo(() => {
        if (!headerProps) return undefined;
        return {
            ...headerProps,
            headerExtra: headerProps.headerExtra ? (
                finalHeaderExtra ? (
                    <div className="flex items-center gap-8">
                        {headerProps.headerExtra}
                        {finalHeaderExtra}
                    </div>
                ) : headerProps.headerExtra
            ) : (finalHeaderExtra || undefined)
        };
    }, [headerProps, finalHeaderExtra]);

    if (isOpen === false || totalSteps === 0) {
        return null;
    }

    const resolvedFinishText = finishText || t('auto_bitti_9a34', 'Bitti');
    const resolvedNextText = nextText || t('auto_ileri_c235', 'İleri');
    const resolvedPrevText = prevText || t('auto_geri_8f21', 'Geri');
    const resolvedCancelText = cancelText || t('auto_iptal_2517', 'İptal');
    const resolvedProcessingText = t('auto_isleniyor_3f1b', 'İşleniyor...');
    const resolvedFooterSummary = currentStep?.props?.footerSummary !== undefined ? currentStep.props.footerSummary : footerSummary;
    const resolvedFooterExtraActions = currentStep?.props?.footerExtraActions !== undefined ? currentStep.props.footerExtraActions : footerExtraActions;
    const shouldRenderPrev = !isTabMode && !(hidePrevOnFirstStep && currentStepIndex === 0);

    const footerElement = (
        <div
            className={`wizard-footer ${stickyFooter ? 'wizard-footer-sticky' : ''} ${resolvedFooterSummary ? 'has-summary' : ''}`}
        >
            {shouldRenderPrev ? (
                <div className="wizard-footer-left">
                    <PrevButton
                        onClick={handleBack}
                        disabled={currentStepIndex === 0 || isFinishing || isCancelling}
                        text={resolvedPrevText}
                    />
                </div>
            ) : !resolvedFooterSummary ? (
                <div />
            ) : null}

            {resolvedFooterSummary && (
                <div className="wizard-footer-summary">
                    {resolvedFooterSummary}
                </div>
            )}

            <div className="wizard-footer-actions">
                {resolvedFooterExtraActions}

                {!hideCancelButton && onClose && (
                    <CancelButton
                        onClick={handleCancel}
                        disabled={isFinishing || isCancelling}
                        isSaving={isCancelling}
                        text={resolvedCancelText}
                    />
                )}

                {!isTabMode && currentStepIndex < totalSteps - 1 ? (
                    <NextButton
                        onClick={handleNext}
                        disabled={isFinishing || isCancelling}
                        text={resolvedNextText}
                    />
                ) : (
                    <FinishButton
                        onClick={handleFinish}
                        disabled={isFinishing || isCancelling}
                        isSaving={isFinishing}
                        text={resolvedFinishText}
                        loadingText={resolvedProcessingText}
                        className="wizard-btn-finish"
                    />
                )}
            </div>
        </div>
    );

    const wizardContent = (
        <div
            id={id}
            ref={containerRef}
            className={`base-card-page wizard-page-wrapper flex-col flex-1 min-h-0 ${stickyFooter ? 'wizard-has-sticky-footer' : ''} ${className || ''}`}
        >
            <BaseCardPageHeader
                title={title || pageTitle}
                icon={icon}
                subtitle={subtitle}
                subtitleLeft={subtitleLeft}
                subtitleRight={subtitleRight}
                headerExtra={finalHeaderExtra}
                breadcrumb={null}
                {...mergedHeaderProps}
            />

            <div className={`wizard-page-container flex-col flex-1 min-h-0 ${showFooterInTabMode ? 'wizard-show-tab-footer' : ''}`}>
                {/* Stepper / Tab Header */}
                {isTabMode ? (
                    <BaseTab
                        className="wizard-tab-header"
                        tabs={steps.map((step, index) => ({
                            id: index,
                            label: step.props.badge ? (
                                <span className="wizard-tab-label-wrap">
                                    <span>{step.props.title}</span>
                                    <span className="wizard-step-badge">{step.props.badge}</span>
                                </span>
                            ) : step.props.title,
                            icon: step.props.icon,
                            hasError: step.props.hasError,
                            errorCount: step.props.errorCount
                        }))}
                        activeId={currentStepIndex}
                        onChange={(tabId) => handleStepClick(Number(tabId))}
                    />
                ) : (
                    <div className="wizard-header">
                        {steps.map((step, index) => {
                            const isActive = index === currentStepIndex;
                            const isCompleted = index < currentStepIndex;
                            const hasStepError = Boolean(step.props.hasError || (step.props.errorCount && step.props.errorCount > 0));
                            const isClickable = (isCompleted || hasStepError || (allowFreeNavigation && !isActive)) && !isFinishing;

                            return (
                                <React.Fragment key={step.props.id || index}>
                                    <div
                                        className={`wizard-step-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''} ${hasStepError ? 'has-error' : ''} ${isClickable ? 'cursor-pointer' : ''} ${!(isActive || isCompleted || hasStepError || allowFreeNavigation) ? 'inactive' : ''}`}
                                        onClick={() => isClickable && handleStepClick(index)}
                                        title={
                                            hasStepError
                                                ? t('auto_eksik_veya_hatali_alanlar', 'Eksik veya hatalı alanlar var')
                                                : isCompleted
                                                    ? t('auto_bu_adima_don', 'Bu adıma dön')
                                                    : allowFreeNavigation && !isActive
                                                        ? t('auto_bu_adima_gec', 'Bu adıma geç')
                                                        : undefined
                                        }
                                    >
                                        <div className={`wizard-step-number ${hasStepError ? 'has-error' : isActive ? 'active' : isCompleted ? 'completed' : 'pending'}`}>
                                            {hasStepError ? <AlertCircle size={16} /> : (isCompleted ? <Check size={16} /> : (step.props.icon || index + 1))}
                                        </div>
                                        <div className="wizard-step-label-group">
                                            <div className="wizard-step-title-row">
                                                <span className={`wizard-step-text ${hasStepError ? 'has-error' : isActive ? 'active' : isCompleted ? 'completed' : 'pending'}`}>
                                                    {step.props.title}
                                                </span>
                                                {hasStepError && (
                                                    <span className="wizard-step-error-badge">
                                                        <AlertCircle size={12} />
                                                        {step.props.errorCount && step.props.errorCount > 0 ? (
                                                            <span>{step.props.errorCount}</span>
                                                        ) : null}
                                                    </span>
                                                )}
                                                {step.props.badge && (
                                                    <span className="wizard-step-badge">
                                                        {step.props.badge}
                                                    </span>
                                                )}
                                            </div>
                                            {step.props.description && (
                                                <span className="wizard-step-desc">
                                                    {step.props.description}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {index < totalSteps - 1 && (
                                        <div className={`wizard-step-divider ${isCompleted ? 'completed' : 'pending'}`} />
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>
                )}

                {/* Opsiyonel Sabit Adım Üst Şeridi (stepBanner) */}
                {stepBanner && (
                    <div className="wizard-step-banner">
                        {stepBanner}
                    </div>
                )}

                {/* Content & Scroll Container */}
                <div className="wizard-content">
                    <div className="wizard-content-inner flex flex-col flex-1">
                        {currentStep}
                    </div>

                    {!stickyFooter && footerElement}
                </div>

                {/* Sabit (Sticky) Footer - Scroll alanının dışında hep görünür */}
                {stickyFooter && footerElement}
            </div>
        </div>
    );

    if (asForm) {
        return (
            <form
                onSubmit={(e) => e.preventDefault()}
                noValidate
                className="flex-1 flex flex-col min-h-0 h-full w-full"
            >
                {wizardContent}
            </form>
        );
    }

    return wizardContent;
};

export default BaseWizardPage;
