/**
 * Webakus UI Core - Depo ve Şube Form Kartı (DepoFormCard)
 * 
 * BaseCard bileşeninden türeyen, firma ve şube/depo yönetiminde lokasyon
 * adreslerinin tanımlanması ve yönetimi için kullanılan standart form kartı bileşenidir.
 * 
 * Başlıca Özellikleri:
 * - BaseCard mimarisi üzerine kurulu MD3 uyumlu görsel kart
 * - Lokasyon türüne (Şube / Depo) göre dinamik ikon ve etiketleme
 * - Header sağ bölümünde konumlandırılmış "Adres Belirle" (AdresSeciciButton) eylemi
 * - "Merkez Şube Adresi ile Aynı Yap" hızlı kopyalama eylemi
 * - Tek başına AcikAdresAutocomplete entegrasyonu
 * - Sıfır inline CSS & tam i18n çoklu dil uyumu
 */

import React from 'react';
import { BaseCard, BasitInput, BaseDropdownSecici, BaseButton } from '@akalin/ui';
import { Building2, Warehouse, Copy, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import AcikAdresAutocomplete, { AcikAdresHierarchyPatch } from '../input/AcikAdresAutocomplete';
import AdresSeciciButton from '../button/AdresSeciciButton';
import { AdresSeciciFormResult } from '../../pages/pageForSelect/AdresSeciciForm';

export interface DepoFormCardItem {
  id?: string | number | null;
  kod?: string;
  kodu?: string;
  ad?: string;
  unvan?: string;
  tur?: number;
  adres?: string;
  acikAdres?: string;
  adresIlId?: number | string | null;
  adresIlceId?: number | string | null;
  adresBucakId?: number | string | null;
  adresKoyId?: number | string | null;
  adresMahalleId?: number | string | null;
  adresCaddeSokakId?: number | string | null;
  adresDisKapiId?: number | string | null;
  adresIcKapiId?: number | string | null;
  [key: string]: any;
}

export interface DepoFormCardProps {
  /**
   * Depo veya şube lokasyon nesnesi
   */
  item: DepoFormCardItem;

  /**
   * Merkez şube adresi ile aynı yapabilmek için referans şube nesnesi (varsa kopyalama butonu açılır)
   */
  branchItem?: DepoFormCardItem | null;

  /**
   * Şube adresini kopyalama butonuna tıklandığında tetiklenir
   */
  onCopyBranchAddress?: (item: DepoFormCardItem, branchItem: DepoFormCardItem) => void;

  /**
   * Adres alanları değiştiğinde tetiklenir
   */
  onAddressChange?: (updatedAddress: any) => void;

  /**
   * "Adres Belirle" butonuna tıklandığında (alt sayfa veya modal için) callback
   */
  onAdresSeciciClick?: (item: DepoFormCardItem) => void;

  /**
   * Kart silinmek istendiğinde tetiklenir
   */
  onDelete?: (item: DepoFormCardItem) => void;

  /**
   * Kartın silinip silinemeyeceği (varsayılan: onDelete tanımlıysa true)
   */
  canDelete?: boolean;

  /**
   * Kart içinden lokasyon türü, kod ve ad bilgilerinin düzenlenmesine izin verir
   */
  allowEditMeta?: boolean;

  /**
   * Lokasyon türü, kod veya ad değiştiğinde tetiklenir
   */
  onItemChange?: (updatedItem: DepoFormCardItem) => void;

  /**
   * Kart için hata mesajı
   */
  error?: string;

  /**
   * Zorunlu alan kontrolü (varsayılan: true)
   */
  required?: boolean;

  /**
   * Devre dışı mı
   */
  disabled?: boolean;

  /**
   * Salt okunur mu
   */
  readOnly?: boolean;

  /**
   * Header bölümündeki "Adres Belirle" butonunu gizleme seçeneği (varsayılan: false)
   */
  hideHeaderAdresSeciciButton?: boolean;

  /**
   * Adres Seçici modalı için Breadcrumb
   */
  breadcrumb?: React.ReactNode;

  /**
   * Ekstra CSS sınıfları
   */
  className?: string;

  /**
   * BaseCard için varyant ('outlined' | 'elevated' | 'filled')
   */
  variant?: 'outlined' | 'elevated' | 'filled';

  /**
   * Dış BaseCard çerçevesini kaldırır (ör. BaseCardPage içinde doğrudan içerik alanında göstermek için)
   */
  bare?: boolean;
}

const DepoFormCard = React.forwardRef<HTMLElement, DepoFormCardProps>(({
  item,
  branchItem,
  onCopyBranchAddress,
  onAddressChange,
  onAdresSeciciClick,
  onDelete,
  canDelete = true,
  allowEditMeta = false,
  onItemChange,
  error,
  required = true,
  disabled = false,
  readOnly = false,
  hideHeaderAdresSeciciButton = false,
  breadcrumb,
  className = '',
  variant = 'outlined',
  bare = false
}, ref) => {
  const { t } = useTranslation();

  const isBranch = item.tur === 3;
  const isWarehouse = !isBranch;
  const canCopyFromBranch = isWarehouse && branchItem && branchItem.adres && branchItem.adres.trim() !== '' && Boolean(onCopyBranchAddress);

  const title = item.ad || item.unvan || item.kod || (isBranch ? t('merkez_sube_bolumu', 'Merkez Şube') : t('merkez_depo_bolumu', 'Merkez Depo'));
  const tagCode = item.kod || item.kodu || '';
  const typeLabel = isBranch ? t('sube', 'Şube') : t('depo', 'Depo');
  const adresLabel = isBranch ? t('sube_adresi', 'Merkez Şube Açık Adresi') : t('depo_adresi', 'Merkez Depo Açık Adresi');

  const handleAdresSeciciSave = (result: AdresSeciciFormResult) => {
    const newIlId = result.ids.adresIlId ? Number(result.ids.adresIlId) : null;
    const newIlceId = result.ids.adresIlceId ? Number(result.ids.adresIlceId) : null;
    const nextAcikAdres = result.acikAdres !== undefined ? result.acikAdres : (result.formattedAdres || item?.adres || '');

    if (onAddressChange) {
      onAddressChange({
        ...(item || {}),
        adres: nextAcikAdres,
        acikAdres: nextAcikAdres,
        adresIlId: newIlId,
        ilId: newIlId,
        adresIlceId: newIlceId,
        ilceId: newIlceId,
        adresBucakId: result.ids.adresBucakId ?? null,
        adresKoyId: result.ids.adresKoyId ?? null,
        adresMahalleId: result.ids.adresMahalleId ?? null,
        adresCaddeSokakId: result.ids.adresCaddeSokakId ?? null,
        adresDisKapiId: result.ids.adresDisKapiId ?? null,
        adresIcKapiId: result.ids.adresIcKapiId ?? null,
        ilAdi: result.parts?.il || null,
        ilceAdi: result.parts?.ilce || null
      });
    }
  };

  const cardBody = (
    <>
      <div className="depo-form-card-header">
        <div className="depo-form-card-header-left">
          <div className={`depo-form-icon-box ${isBranch ? 'sube' : 'depo'}`}>
            {isBranch ? <Building2 size={20} /> : <Warehouse size={20} />}
          </div>
          <div>
            <h4 className="depo-form-title">{title}</h4>
            <div className="depo-form-subtitle">
              {tagCode && <span className="depo-form-tag">{tagCode}</span>}
              {tagCode && <span>•</span>}
              <span>{typeLabel}</span>
            </div>
          </div>
        </div>

        <div className="depo-form-card-header-right flex items-center gap-8">
          {canCopyFromBranch && (
            <button
              type="button"
              className="depo-copy-btn"
              onClick={() => onCopyBranchAddress && onCopyBranchAddress(item, branchItem!)}
              title={t('sube_adresini_kopyala', 'Merkez Şube Adresini Kopyala')}
            >
              <Copy size={14} />
              <span>{t('sube_adresi_ile_ayni', 'Merkez Şube Adresi ile Aynı Yap')}</span>
            </button>
          )}

          {!hideHeaderAdresSeciciButton && !readOnly && (
            <AdresSeciciButton
              disabled={disabled}
              className="depo-header-adres-btn"
              text={t('adres_belirle', 'Adres Belirle')}
              breadcrumb={breadcrumb}
              onClick={onAdresSeciciClick ? () => onAdresSeciciClick(item) : undefined}
              initialData={{
                adres: item.adres || item.acikAdres || '',
                adresIlId: item.adresIlId ?? item.ilId,
                adresIlceId: item.adresIlceId ?? item.ilceId,
                adresBucakId: item.adresBucakId,
                adresKoyId: item.adresKoyId,
                adresMahalleId: item.adresMahalleId,
                adresCaddeSokakId: item.adresCaddeSokakId,
                adresDisKapiId: item.adresDisKapiId,
                adresIcKapiId: item.adresIcKapiId
              }}
              onSave={handleAdresSeciciSave}
            />
          )}

          {onDelete && canDelete && !readOnly && !disabled && (
            <BaseButton
              type="button"
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={() => onDelete(item)}
              title={t('sil', 'Sil')}
            />
          )}
        </div>
      </div>

      {allowEditMeta && !readOnly && (
        <div className="form-grid" style={{ marginBottom: '12px' }}>
          <div className="form-field">
            <label className="form-label">{t('lokasyon_turu', 'Tür')}</label>
            <BaseDropdownSecici
              value={isBranch ? 3 : 1}
              disabled={disabled}
              options={[
                { id: 3, label: t('magaza_sube', 'Mağaza / Şube') },
                { id: 1, label: t('depo', 'Depo') }
              ]}
              onChange={(val) => {
                if (!onItemChange) return;
                const nextTur = Number(val) === 3 ? 3 : 1;
                onItemChange({ ...item, tur: nextTur });
              }}
            />
          </div>

          <div className="form-field">
            <label className="form-label">{t('lokasyon_kodu', 'Kod')}</label>
            <BasitInput
              value={item.kod ?? item.kodu ?? ''}
              disabled={disabled}
              placeholder={isBranch ? 'SUB-01' : 'DEP-01'}
              onChange={(e) => {
                if (!onItemChange) return;
                onItemChange({ ...item, kod: e.target.value, kodu: e.target.value });
              }}
            />
          </div>

          <div className="form-field">
            <label className="form-label">{t('lokasyon_adi', 'Ad')}</label>
            <BasitInput
              value={item.ad ?? item.unvan ?? ''}
              disabled={disabled}
              placeholder={isBranch ? t('merkez_sube_bolumu', 'Merkez Şube') : t('merkez_depo_bolumu', 'Merkez Depo')}
              onChange={(e) => {
                if (!onItemChange) return;
                onItemChange({ ...item, ad: e.target.value, unvan: e.target.value });
              }}
            />
          </div>
        </div>
      )}

      <AcikAdresAutocomplete
        value={item.adres || item.acikAdres || ''}
        label={adresLabel}
        error={error}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        ilId={item.adresIlId ?? item.ilId ?? null}
        ilceId={item.adresIlceId ?? item.ilceId ?? null}
        ilAdi={item.ilAdi ?? null}
        ilceAdi={item.ilceAdi ?? null}
        adresKoyId={item.adresKoyId ?? null}
        adresMahalleId={item.adresMahalleId ?? null}
        adresCaddeSokakId={item.adresCaddeSokakId ?? null}
        adresDisKapiId={item.adresDisKapiId ?? null}
        adresIcKapiId={item.adresIcKapiId ?? null}
        rows={3}
        onChange={(text) => {
          if (onAddressChange) {
            onAddressChange({
              ...(item || {}),
              adres: text,
              acikAdres: text
            });
          }
        }}
        onSelectHierarchy={(patch: AcikAdresHierarchyPatch) => {
          if (!onAddressChange) return;
          const nextIlId = patch.adresIlId !== undefined ? patch.adresIlId : (item.adresIlId ?? item.ilId ?? null);
          const nextIlceId = patch.adresIlceId !== undefined ? patch.adresIlceId : (item.adresIlceId ?? item.ilceId ?? null);
          onAddressChange({
            ...(item || {}),
            adres: patch.adres,
            acikAdres: patch.adres,
            adresIlId: nextIlId,
            ilId: nextIlId,
            adresIlceId: nextIlceId,
            ilceId: nextIlceId,
            ilAdi: patch.ilAdi !== undefined ? patch.ilAdi : item.ilAdi,
            ilceAdi: patch.ilceAdi !== undefined ? patch.ilceAdi : item.ilceAdi,
            adresKoyId: patch.adresKoyId !== undefined ? patch.adresKoyId : (item.adresKoyId ?? null),
            adresMahalleId: patch.adresMahalleId !== undefined ? patch.adresMahalleId : (item.adresMahalleId ?? null),
            adresCaddeSokakId: patch.adresCaddeSokakId !== undefined ? patch.adresCaddeSokakId : null,
            adresDisKapiId: patch.adresDisKapiId !== undefined ? patch.adresDisKapiId : null,
            adresIcKapiId: patch.adresIcKapiId !== undefined ? patch.adresIcKapiId : null
          });
        }}
      />
    </>
  );

  if (bare) {
    return (
      <div ref={ref as any} className={`depo-form-bare ${error ? 'has-error' : ''} ${className}`}>
        {cardBody}
      </div>
    );
  }

  return (
    <BaseCard
      ref={ref}
      variant={variant}
      className={`depo-form-card ${error ? 'has-error' : ''} ${className}`}
    >
      {cardBody}
    </BaseCard>
  );
});

DepoFormCard.displayName = 'DepoFormCard';

export default DepoFormCard;

