/**
 * Akalin UI - Modern, Standalone UI Component Library
 * Design system, base pages, components, alerts, context, and utilities.
 */

// 1. Base Pages & Layouts
export { default as BasePage, type BasePageProps } from './pages/base/BasePage';
export { default as BaseSystemPage, BaseSystemPageContext, useBaseSystemPage, type BaseSystemPageProps, type BaseSystemPageBaseProps, type BaseSystemPageContextValue, type BaseSystemPageSearchField, type BaseSystemPageSearchQuery, type BaseSystemPageSearchConfig, type SystemSettingModule } from './pages/base/BaseSystemPage';
export { default as BaseListPage, type BaseListPageProps } from './pages/base/BaseListPage';
export { default as BaseCardPage, type BaseCardPageProps, type BreadcrumbSubItem } from './pages/base/BaseCardPage';
export { default as BaseFormPage, type BaseFormPageProps, type FormComponentProps } from './pages/base/BaseFormPage';
export { default as BaseDocumentPage, DocumentHeaderPanel, DocumentHeaderField, DocumentFormContext, DocumentHeaderFieldContext, type BaseDocumentPageProps, type DocumentHeaderPanelProps, type DocumentHeaderFieldProps, type DocumentCurrencyProps } from './pages/base/BaseDocumentPage';
export { default as BaseWizardPage, WizardStep, type BaseWizardPageProps, type WizardStepProps } from './pages/base/BaseWizardPage';
export { default as BaseSelectionList, type BaseSelectionListProps } from './pages/base/BaseSelectionList';
export { default as BasePopup, type BasePopupProps } from './pages/base/BasePopup';
export { default as BaseCrudPopup } from './pages/base/BaseCrudPopup';
export { default as BaseModalCrud, type BaseModalCrudProps } from './pages/base/BaseModalCrud';
export { default as BaseSeciciModal, type BaseSeciciModalProps } from './pages/base/BaseSeciciModal';
export { default as Modal, type ModalProps } from './pages/base/Modal';
export { default as BaseListAiModal, type BaseListAiModalProps } from './pages/base/BaseListAiModal';
export { default as BaseChatPage, BaseAiChatPage, type BaseChatPageProps, type ChatMessage, type ChatSession, type ChatAgent, type ChatAttachment, type PromptSuggestion } from './pages/base/BaseChatPage';
export { default as BasePromptDialog, type BasePromptDialogProps } from './alerts/BasePromptDialog';

// 2. Base Components
export { default as BaseInput, type BaseInputProps, HarfDonusumu, type TextCasing, applyCasing, resolveActiveCasing, getCssTextTransform, InputSettingsContext, InputSettingsProvider, useInputSettings, type InputSettingsContextType } from './components/base/input/BaseInput';
export { default as BaseNumericInput, type BaseNumericInputProps } from './components/base/input/BaseNumericInput';
export { BaseListInput, type BaseListInputProps, type Column as BaseListInputColumn } from './components/base/input/BaseListInput';
export { default as Chip, type ChipProps, type ChipVariant } from './components/base/chip/Chip';
export { default as ChipInput, type ChipInputProps, type ChipInputItem, type ChipInputDelimiter } from './components/base/input/ChipInput';
export { default as BaseSeciciInput, type BaseSeciciInputProps } from './components/base/input/BaseSeciciInput';
export { default as BaseTreeDropdownSecici, type BaseTreeDropdownSeciciProps, type TreeDropdownNode } from './components/base/input/BaseTreeDropdownSecici';
export { default as BaseButton, type BaseButtonProps } from './components/base/button/BaseButton';
export { default as BaseFloatCircleButton, type BaseFloatCircleButtonProps } from './components/base/button/BaseFloatCircleButton';
export { default as BaseMenuButton, type BaseMenuButtonProps, type MenuButtonItem } from './components/base/button/BaseMenuButton';
export { BaseCard, type BaseCardProps, type CardVariant } from './components/base/card';
export { default as BaseDashboardView, type BaseDashboardViewProps } from './components/base/view/BaseDashboardView';
export { default as BaseJsonView, JsonView, type BaseJsonViewProps, type JsonViewProps } from './components/base/view/BaseJsonView';
export {
  DashboardStatCard,
  type DashboardStatCardProps,
  DashboardTimelineChartView,
  type DashboardTimelineChartViewProps,
  type DashboardTimelineChartSeries,
  DashboardDistributionView,
  type DashboardDistributionViewProps,
  type DashboardDistributionItem,
  DashboardActivityFeedView,
  type DashboardActivityFeedViewProps,
  type DashboardActivityEvent
} from './components/dashboard';
export { default as BaseProgressBar, type BaseProgressBarProps } from './components/base/progress/BaseProgressBar';
export {
  BaseSwitch,
  type BaseSwitchProps,
  BaseSwitchRow,
  type BaseSwitchRowProps,
  BaseDualSwitch,
  type BaseDualSwitchProps,
  type BaseDualSwitchOption
} from './components/base/switch';
export { BaseCheckbox, type BaseCheckboxProps } from './components/base/checkbox';
export { BaseTreeView, type BaseTreeViewProps, type TreeItem } from './components/base/treeview/BaseTreeView';
export { default as BaseTreeTableView, type BaseTreeTableViewProps, type BaseTreeTableItem } from './components/base/treeview/BaseTreeTableView';
export {
  BaseFlowchart,
  computeAutoLayoutPositions,
  BaseFlowchartNode,
  FlowchartStartNode,
  FlowchartInputNode,
  FlowchartProcessNode,
  FlowchartDecisionNode,
  FlowchartDocumentNode,
  FlowchartStorageNode,
  FlowchartScriptNode,
  FlowchartLoopNode,
  FlowchartEndNode,
  FlowchartPageNode,
  FlowchartToolSubNode,
  FlowchartNodeToolDock,
  BaseFlowchartConnector,
  type FlowchartStepItem,
  type FlowchartEdgeItem,
  type FlowchartAutoLayoutOptions,
  type FlowchartRenderNodeContext,
  type FlowchartPaletteItem,
  type FlowchartAttachedToolItem,
  type FlowchartPoint,
  type FlowchartLoopMeta,
  type FlowchartConnectionBranch,
  type BaseFlowchartProps,
  type FlowchartNodeShape,
  type FlowchartNodeVariant,
  type BaseFlowchartNodeProps,
  type FlowchartStartNodeProps,
  type FlowchartInputNodeProps,
  type FlowchartProcessNodeProps,
  type FlowchartDecisionNodeProps,
  type FlowchartDocumentNodeProps,
  type FlowchartStorageNodeProps,
  type FlowchartScriptNodeProps,
  type FlowchartLoopNodeProps,
  type FlowchartEndNodeProps,
  type FlowchartPageNodeProps,
  type FlowchartToolSubNodeProps,
  type FlowchartNodeToolDockProps,
  type BaseFlowchartConnectorProps
} from './components/base/flowchart';
export { default as BaseDropdownSecici, type BaseDropdownSeciciProps, type DropdownOption } from './components/base/list/BaseDropdownSecici';
export { default as BaseObjectList, type BaseObjectListProps, type ObjectListLayout } from './components/base/list/BaseObjectList';
export { default as BaseBarkodOkuyucu, type BaseBarkodOkuyucuProps } from './components/base/scanner/BaseBarkodOkuyucu';

// 3. Cards
export { default as Card } from './components/card/Card';
export { default as BaseCardPageHeader, default as CardPageHeader, type BaseCardPageHeaderProps, type BaseCardPageHeaderProps as CardPageHeaderProps } from './components/card/BaseCardPageHeader';
export {
  default as BaseSystemCard,
  default as SystemModuleCard,
  default as SystemCard,
  type BaseSystemCardProps,
  type BaseSystemCardDetailItem,
  type BaseSystemCardStatus,
  type BaseSystemCardBorderHighlight,
  type BaseSystemCardIconBoxVariant
} from './components/card/BaseSystemCard';
export { default as PolicySettingCard, default as AyarCard, type PolicySettingCardProps, type PolicySettingCardProps as AyarCardProps } from './components/card/PolicySettingCard';
export { default as NotificationCard, type NotificationCardProps, type NotificationType, type NotificationAction } from './components/card/NotificationCard';
export { default as AdminNotificationCard, type AdminNotificationCardProps, type AdminNotificationAction, type AdminNotificationSeverity, type AdminNotificationCategory } from './components/card/AdminNotificationCard';
export { default as SistemKart, type SistemKartProps } from './components/card/SistemKart';
export { default as UserCard, type UserCardProps, type UserCardItem } from './components/card/UserCard';
export { default as EmailTemplateCard, type EmailTemplateCardProps } from './components/card/EmailTemplateCard';
export { default as BulutDepolamaCard, type BulutDepolamaCardProps, type BulutDepolamaItem } from './components/card/BulutDepolamaCard';
export { default as MigrationFieldCard, default as MigrationOptionCard, type MigrationFieldCardProps, type MigrationOptionCardProps } from './components/card/MigrationFieldCard';

// 4. Tables, Grids, Lists, Tabs, Menus & Tree Views
export { default as DataTable, type DataTableProps, type DataTableGroup, type Column, type Column as DataTableColumn, type FetchDataArgs } from './components/grid/DataTable';
export { default as SpreadsheetGrid, type SpreadsheetGridProps, type SpreadsheetSettingsColumnPosition, type SpreadsheetExpandedRowHelpers } from './components/grid/spreadsheet/SpreadsheetGrid';
export { default as CardList, type CardListProps } from './components/list/CardList';
export { default as TabLayout, type TabLayoutProps, type BaseTabItem } from './components/tab/TabLayout';
export { default as Breadcrumb, type BreadcrumbProps, type BreadcrumbItem } from './components/breadcrumb/Breadcrumb';
export { default as ActionMenu, type ActionMenuProps, type ActionMenuItem, type ActionMenuButtonVariant } from './components/menu/ActionMenu';
export { default as DrawerMenu, type DrawerMenuProps, type DrawerUser, type DrawerMenuItem } from './components/menu/DrawerMenu';
export { default as Sidebar, type SidebarProps, type SidebarItem, type SidebarBadge, type FlyoutState } from './components/sidebar';
export { SidebarFlyout, type SidebarFlyoutProps } from './components/sidebar/SidebarFlyout';
export { CloudDirectoryView, type CloudDirectoryViewProps, type CloudFolderItem } from './components/treeview/CloudDirectoryView';
export {
  default as TreeTableView,
  FaaliyetAlanlariTreeView,
  type TreeTableViewProps,
  type FaaliyetAlanlariTreeViewProps,
  type TreeTableItem,
  type FaaliyetAlaniItem,
  type FeaturePresetOption,
  DEFAULT_FEATURE_PRESETS
} from './components/treeview/TreeTableView';

// 5. Inputs & Buttons
export { default as BasitInput, type BasitInputProps } from './components/input/BasitInput';
export { default as AramaInput, type AramaInputProps } from './components/input/AramaInput';
export { default as TamsayiInput, type TamsayiInputProps } from './components/input/TamsayiInput';
export { default as YuzdelikInput, type YuzdelikInputProps } from './components/input/YuzdelikInput';
export { default as NotInput, type NotInputProps } from './components/input/NotInput';
export { default as DateInput, type DateInputProps } from './components/input/DateInput';
export { default as DateRangeInput, TarihAraligiSecici, type DateRangeInputProps, type TarihAraligiSeciciProps } from './components/input/DateRangeInput';
export { default as PhoneInput, type PhoneInputProps, formatPhoneNumber, validatePhoneNumber } from './components/input/PhoneInput';
export { default as EmailInput, type EmailInputProps } from './components/input/EmailInput';
export { default as EpostaSeciciInput, epostaSeciciInput, type EpostaSeciciInputProps, EMAIL_FORMAT_REGEX, isValidEmailAddress } from './components/input/EpostaSeciciInput';
export { default as CurrencyInput, type CurrencyInputProps } from './components/input/CurrencyInput';
export {
  default as AcikAdresAutocomplete,
  EMPTY_ACIK_ADRES_BOLGE,
  buildBolgeOzet,
  type AcikAdresModu,
  type AcikAdresBolgeSecimItem,
  type AcikAdresBolgeValue,
  type AcikAdresAutocompleteProps,
  type AcikAdresSuggestionItem,
  type AcikAdresHierarchyPatch,
  type AdresValue
} from './components/input/AcikAdresAutocomplete';
export { default as BarcodeScannerInput, type BarcodeScannerInputProps, canOpenBarcodeScanner } from './components/input/BarcodeScannerInput';
export { default as IbanInput, type IbanInputProps, validateIBAN, formatIBAN } from './components/input/IbanInput';
export { default as AnahtarOlusturucuInput, ApiKeyInput, type AnahtarOlusturucuInputProps, type ApiKeyInputProps, generateRandomApiKey } from './components/input/AnahtarOlusturucuInput';
export { default as IdOlusturucuInput, IdInput, type IdOlusturucuInputProps, type IdInputProps, type IdCasingMode, generateRandomId, formatIdInput, normalizeIdValue, resolveIdCasingMode } from './components/input/IdOlusturucuInput';
export { default as McpVarlikSeciciInput, type McpVarlikSeciciInputProps, type McpVarlikEntity } from './components/input/McpVarlikSeciciInput';
export { default as SaveButton } from './components/button/SaveButton';
export { default as DocumentSaveButton, type DocumentSaveButtonProps } from './components/button/DocumentSaveButton';
export { default as CancelButton } from './components/button/CancelButton';
export { default as BackButton, type BackButtonProps } from './components/button/BackButton';
export { default as OkButton, type OkButtonProps } from './components/button/OkButton';
export { default as NextButton, type NextButtonProps } from './components/button/NextButton';
export { default as PrevButton, type PrevButtonProps } from './components/button/PrevButton';
export { default as FinishButton, type FinishButtonProps } from './components/button/FinishButton';
export { default as UploadButton } from './components/button/UploadButton';
export { default as EkleMenuButton, type EkleMenuButtonProps } from './components/button/EkleMenuButton';
export { default as EkleFloatCircleButton, type EkleFloatCircleButtonProps } from './components/button/EkleFloatCircleButton';
export { default as TumunuOkunduIsaretleButton, type TumunuOkunduIsaretleButtonProps } from './components/button/TumunuOkunduIsaretleButton';
export { default as TumunuTemizleButton, type TumunuTemizleButtonProps } from './components/button/TumunuTemizleButton';

// 6. Views, Editors, Dialogs, Modals, Progress & AI
export { default as HtmlEditor, type HtmlEditorProps, type HtmlEditorTemplate } from './components/editor/HtmlEditor';
export {
  default as TemplateBuilder,
  type TemplateBuilderProps,
  type TemplateTagGroup,
  type TemplateBlock,
  type CasingOption,
  TEMPLATE_CASING_OPTIONS,
  parseTagContent,
  buildTagText,
  replaceTemplateTag
} from './components/customs/panel/TemplateBuilder';
export { default as TutarView, type TutarViewProps } from './components/customs/view/TutarView';
export { default as PhoneView, type PhoneViewProps } from './components/customs/view/PhoneView';
export { default as IbanView, type IbanViewProps } from './components/customs/view/IbanView';
export {
  default as ParaBirimiView,
  resolveCurrencyMeta,
  type ParaBirimiViewProps,
  type CurrencySymbolPosition,
  type ResolvedCurrencyMeta
} from './components/customs/view/ParaBirimiView';
export { default as CurrencyIcon, type CurrencyIconProps } from './components/customs/view/CurrencyIcon';
export { default as BaseDetailDialog } from './components/dialog/BaseDetailDialog';
export { default as AlertDialog, type AlertDialogProps } from './components/dialog/AlertDialog';
export { default as FileUploadProgressBar, type FileUploadProgressBarProps } from './components/progress/FileUploadProgressBar';
export { default as StorageQuotaBar, type StorageQuotaBarProps } from './components/progress/StorageQuotaBar';
export { default as AiTypingIndicator, type AiTypingIndicatorProps } from './components/progress/AiTypingIndicator';
export { default as AiResponseTimer, type AiResponseTimerProps, type AiResponseStageStep } from './components/progress/AiResponseTimer';
export { default as AiThinkingDetails, type AiThinkingDetailsProps } from './components/progress/AiThinkingDetails';
export { default as SyncProgressModal, type SyncProgressModalProps, type SyncReport, type SyncProgressData } from './components/progress/SyncProgressModal';
export { default as PageLoader, type PageLoaderProps } from './components/progress/PageLoader';
export { default as ErrorBoundary, type ErrorBoundaryProps } from './components/common/ErrorBoundary';
export { default as FieldError, type FieldErrorProps } from './components/common/FieldError';
export { default as UndoDeleteBar, type UndoDeleteBarProps } from './components/notification/UndoDeleteBar';
export { default as FilesOnClouds, type FilesOnCloudsProps, type FilesOnCloudsHandle, registerCloudFilesComponent, getCloudFilesComponent } from './components/customs/cloud/FilesOnClouds';
export { default as UploadToCloud, type UploadToCloudProps, registerUploadToCloudComponent, getUploadToCloudComponent } from './components/customs/cloud/UploadToCloud';
export { default as BarcodeScannerModal, type BarcodeScannerModalProps } from './components/modal/BarcodeScannerModal';
export { default as LLMSeciciInput, type LLMSeciciInputProps, type LLMSaglayiciOption } from './components/customs/select/LLMSeciciInput';
export { default as YZModelSecici, type YZModelSeciciProps, type YZModelOption } from './components/customs/select/YZModelSecici';
export { default as BaseAiAssistantModal, type BaseAiAssistantModalProps } from './components/modal/BaseAiAssistantModal';

// 7. Alerts, Context & Utils
export { default as AlertDialogContext, AlertDialogProvider, useAlertDialog, type AlertDialogContextType } from './alerts/AlertDialogContext';
export { HeaderProvider, useHeader, useHeaderApi, useDocumentDirty, type HeaderContextType } from './context/HeaderContext';
export {
  registerUserPreferenceAdapter,
  clearUserPreferenceCache,
  getPagePreferences,
  saveUserPreference,
  removeUserPreference,
  normalizePreferencePath,
  PagePreferenceProvider,
  usePagePreferenceCode,
  useUserPreference,
  type UserPreferenceRecord,
  type UserPreferenceUpsertPayload,
  type UserPreferenceAdapter,
  type UseUserPreferenceOptions
} from './context/UserPreferenceContext';
export { createSingletonContext } from './utils/createSingletonContext';
export { formatCurrency } from './utils/formatters';
export { extractTextFromNode, updateDocumentTitle, autoFocusFirstInput, focusNextElement, isInteractiveInputElement } from './utils/domUtils';
export { isNativePlatform, isMobileBrowser, isMobileDevice } from './utils/device';

// 8. Module Core & Settings Architecture (Re-exported from @akalin/module_core)
export * from '@akalin/module_core';
export { type IModuleSettingsProps, type IModuleSettingsDefinition } from './modules/IModuleSettings';
export { ModuleSettingsRegistry } from './modules/ModuleSettingsRegistry';

// 9. Global Search Module & Architecture (Re-exported from @akalin/global_search_module)
export * from '@akalin/global_search_module';
export { default as GlobalSearch, type GlobalSearchProps, type SearchType } from './components/customs/search/GlobalSearch';

// 10. ERP & Domain Selectors & Inputs
export { default as CariSeciciInput } from './components/customs/select/CariSeciciInput';
export { default as UrunGrupSeciciModal } from './pages/pageForSelect/UrunGrupSeciciModal';
export { default as UrunGrupSecici, type UrunGrupSeciciProps } from './components/customs/select/UrunGrupSecici';
export { default as HizmetGrupSecici, type HizmetGrupSeciciProps } from './components/customs/select/HizmetGrupSecici';
export { default as GelirGiderKartiSeciciInput, type GelirGiderKartiSeciciInputProps } from './components/input/GelirGiderKartiSeciciInput';
export { default as IrsaliyeSeciciInput, type IrsaliyeSeciciInputProps } from './components/input/IrsaliyeSeciciInput';
export { default as SiparisSeciciInput, type SiparisSeciciInputProps } from './components/input/SiparisSeciciInput';
export { default as UrunSeciciInput, type UrunSeciciInputProps } from './components/input/UrunSeciciInput';
export { default as SeriNumaraTutucu, SeriNumaraInput, type SeriNumaraTutucuProps } from './components/input/SeriNumaraTutucu';
export { default as BankaSecici, type BankaSeciciProps } from './components/customs/select/BankaSecici';
export { default as BankaSubeSecici, type BankaSubeSeciciProps } from './components/customs/select/BankaSubeSecici';
export { default as BankaHesapSecici, type BankaHesapSeciciProps } from './components/customs/select/BankaHesapSecici';
export { default as KasaSecici, type KasaSeciciProps } from './components/customs/select/KasaSecici';
export { default as KdvSecici, type KdvSeciciProps } from './components/customs/select/KdvSecici';
export { default as MarkaSecici, type MarkaSeciciProps } from './components/customs/select/MarkaSecici';
export { default as FiyatFarkiSecici, type FiyatFarkiSeciciProps } from './components/customs/select/FiyatFarkiSecici';
export { default as TedarikDurumuSecici, type TedarikDurumuSeciciProps } from './components/customs/select/TedarikDurumuSecici';
export { default as StokTakipYontemiSecici, type StokTakipYontemiSeciciProps } from './components/customs/select/StokTakipYontemiSecici';
export { default as PosGeriDonusTuruSecici, type PosGeriDonusTuruSeciciProps } from './components/customs/select/PosGeriDonusTuruSecici';
export { default as PosTipiSecici, type PosTipiSeciciProps } from './components/customs/select/PosTipiSecici';
export { default as ParaBirimiSelector, type ParaBirimiSelectorProps } from './components/customs/select/ParaBirimiSelector';
export { default as ParaBirimiSecici, type ParaBirimiSeciciProps } from './components/customs/select/ParaBirimiSecici';
export { default as BirimSecici, type BirimSeciciProps } from './components/customs/select/BirimSecici';
export { default as CariTuruSeciciInput, type CariTuruSeciciInputProps, type CariTuruValuePayload, type CariTuruYapilandirma, type CariTuruBranchConfig, buildCariTuruTreeData } from './components/customs/select/CariTuruSeciciInput';
export { default as UrunVeHizmetTuruSeciciInput, type UrunVeHizmetTuruSeciciInputProps, type UrunVeHizmetTuruOption, URUN_VE_HIZMET_TURLERI } from './components/customs/select/UrunVeHizmetTuruSeciciInput';
export { default as FiyatTanimSecici, type FiyatTanimSeciciProps } from './components/customs/select/FiyatTanimSecici';
export { default as SubeSecici, type SubeSeciciProps } from './components/customs/select/SubeSecici';
export { default as DepoSecici, type DepoSeciciProps, type DepoItem } from './components/customs/select/DepoSecici';
export { default as DepoBelgeSecici, type DepoBelgeSeciciProps } from './components/customs/select/DepoBelgeSecici';
export { default as AdresSeciciForm, type AdresSeciciFormProps, type AdresSeciciFormResult, AdresSeciciModal, type AdresSeciciModalProps, type AdresSeciciModalResult } from './pages/pageForSelect/AdresSeciciForm';
export { default as CariAdresSecici, CariAdresSeciciModal, type CariAdresSeciciProps, type CariAdresSeciciModalProps, type CariAdresItem } from './pages/pageForSelect/CariAdresSecici';
export { default as ParaBirimiSeciciModal, type ParaBirimiSeciciModalProps } from './pages/pageForSelect/ParaBirimiSeciciModal';
export { default as VergiKimlikInput, default as VergiNoInput, type VergiKimlikInputProps, type VergiKimlikTuru, validateVKN, validateTCKN, validateVergiKimlik } from './components/input/VergiKimlikInput';
export { default as BelgeListInput, type BelgeListInputProps, type BelgeItem } from './components/customs/input/BelgeListInput';
export {
  default as DosyaTipiFiltresiSecici,
  DosyaTuruSecici,
  DosyaTipiSecici,
  FILE_FILTER_PRESETS,
  resolveFileFilterExtensions,
  resolveFileFilterAccept,
  buildGroupedFileFilterOptions,
  type FileFilterCategory,
  type FileFilterPresetItem,
  type DosyaTipiFiltresiChangePayload,
  type DosyaTipiFiltresiSeciciProps,
  type DosyaTuruSeciciProps,
  type DosyaTipiSeciciProps,
} from './components/customs/select/DosyaTipiFiltresiSecici';

// 11. ERP & Domain Cards
export { default as AdresCard, type AdresCardProps, type AdresItem } from './components/card/AdresCard';
export { default as DepoVeSubeCard, type DepoVeSubeCardProps, type DepoVeSubeItem } from './components/card/DepoVeSubeCard';
export { default as FirmaCard, type FirmaCardProps, type FirmaCardItem } from './components/card/FirmaCard';
export { default as ModulCardBasit, type ModulCardBasitProps, type ModulItem } from './components/card/ModulCardBasit';
export { default as ModulCard, type ModulCardProps, type ModulData, type ModulScope, type ModulStatus, type ModulType } from './components/card/ModulCard';
export { default as DepoFormCard, type DepoFormCardProps, type DepoFormCardItem } from './components/card/DepoFormCard';
export { default as RolCard, default as RolSecimKarti, type RolCardProps, type RolCardProps as RolSecimKartiProps, type RolCardItem } from './components/card/RolCard';
export { default as KDVCard, type KDVCardProps } from './components/customs/card/KDVCard';
export { default as ParaBirimCard, type ParaBirimCardProps } from './components/card/ParaBirimCard';
export { default as KasaCard, type KasaCardProps } from './components/card/KasaCard';

// 12. ERP & Domain Buttons
export { default as AdresSeciciButton, type AdresSeciciButtonProps } from './components/button/AdresSeciciButton';
export { default as CariAdresSeciciButton, type CariAdresSeciciButtonProps } from './components/button/CariAdresSeciciButton';
export { default as TopluSeriNoOkutButton, type TopluSeriNoOkutButtonProps } from './components/button/TopluSeriNoOkutButton';

// 13. ERP & Domain Panels & Grids
export { default as DocumentResultPanel, type DocumentResultPanelProps, type ResultItem } from './components/customs/panel/documentResultPanel/DocumentResultPanel';
export { default as DocumentResultPanelsGroup, type DocumentResultPanelsGroupProps } from './components/customs/panel/documentResultPanel/DocumentResultPanelsGroup';
export { default as DocumentResultPanelEditDialog, type DocumentResultPanelEditDialogProps } from './components/customs/panel/documentResultPanel/DocumentResultPanelEditDialog';
export * from './components/customs/panel/KampanyaRuleViewPanel';
export { default as BirimlerGrid, type BirimlerGridProps, type BirimItem, type BirimTipiOption } from './components/grid/BirimlerGrid';

// 14. ERP & Domain Modals & Popups
export { default as ModulTanitimModal, type ModulTanitimModalProps } from './components/modal/ModulTanitimModal';
export { default as useModulGate, type UseModulGateOptions } from './hooks/UI/useModulGate';
export { default as SeriNoGirisModal, type SeriNoGirisModalProps } from './components/modal/SeriNoGirisModal';
export { default as UrunSeriNoListModal, type UrunSeriNoListModalProps } from './components/modal/UrunSeriNoListModal';
export { default as UrunSeciciModal, type UrunSeciciModalProps, UrunSeciciList, type UrunSeciciListProps } from './pages/popupForSelect/UrunSeciciModal';
export { default as SiparisSeciciModal, type SiparisSeciciModalProps, SiparisSeciciList, type SiparisSeciciListProps } from './pages/popupForSelect/SiparisSeciciModal';
export { default as IrsaliyeSeciciModal, type IrsaliyeSeciciModalProps } from './pages/popupForSelect/IrsaliyeSeciciModal';
export { default as GelirGiderKartiSeciciModal, type GelirGiderKartiSeciciModalProps } from './pages/popupForSelect/GelirGiderKartiSeciciModal';
export { default as BelgeBaslikSeciciModal, type BelgeBaslikSeciciModalProps, type BelgeBaslik } from './pages/popupForSelect/BelgeBaslikSeciciModal';
export { default as OzellikTanimSeciciModal, type OzellikTanimSeciciModalProps } from './pages/popupForSelect/OzellikTanimSeciciModal';
export { default as CekSenetPortfoySeciciModal, type CekSenetPortfoySeciciModalProps } from './pages/popupForSelect/CekSenetPortfoySeciciModal';
export { default as DepoBelgeSeciciModal, type DepoBelgeSeciciModalProps, type DepoBelgeItem } from './pages/popupForSelect/DepoBelgeSeciciModal';

// 15. AI Chat & Interaction
export { AiChatProvider, useAiChat, resolveRouteToAgentCode, matchAgentForRoute, type AiSession, type AiMessage, type AiPanelMode, type AiPageContext } from './context/AiChatContext';
export { default as AiChatPanel, type AiChatPanelProps, type CloudFileItem } from './pages/ai/AiChatPanel';
export { default as AiActionCard, type AiActionCardProps } from './pages/ai/AiActionCard';

// 16. ERP Utilities
export { formatAdres, type FormatAdresParams } from './utils/adresFormatter';
export { renderStokDurumu, type RenderStokDurumuOptions, formatCompactNumber } from './utils/stokUtils';
export { resolveLegacyAddress, type LegacyAddressInput, type ResolvedAddressResult } from './utils/adresResolver';

// 17. Notification Module & Architecture (Re-exported from @akalin/notification_module)
export * from '@akalin/notification_module';

// 18. Webakus Hooks & Architecture
export { usePageTitle, formatBrowserTabTitle } from './hooks/usePageTitle';
export { useTableNavigation, type TableNavigationProps } from './hooks/useTableNavigation';
export { useTableAction } from './hooks/useTableAction';
export { useFormAutoFocus } from './hooks/useFormAutoFocus';
export { useDocumentLayout } from './hooks/useDocumentLayout';
export { usePersistentTab, type UsePersistentTabOptions, type PersistentTabItem } from './hooks/usePersistentTab';
export { useCardValidation } from './hooks/UI/useCardValidation';
export { useCardRules } from './hooks/UI/useCardRules';
export { useDocumentRules } from './hooks/UI/useDocumentRules';
export { useDocumentItems, type UseDocumentItemsOptions } from './hooks/UI/useDocumentItems';
export { useDocumentDraft } from './hooks/UI/useDocumentDraft';
export { useAdminValidation } from './hooks/admin/useAdminValidation';
export { useAdminAutoFocus } from './hooks/admin/useAdminAutoFocus';

// 19. Document Draft Management
export { DocumentDraftManager, getDraftKey, getAllPossibleKeys, isDraftMeaningful, getDocumentDraft, saveDocumentDraft, clearDocumentDraft, type DocumentDraftPayload } from './utils/DocumentDraftManager';

