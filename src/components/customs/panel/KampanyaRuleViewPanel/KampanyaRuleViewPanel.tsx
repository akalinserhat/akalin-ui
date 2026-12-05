import React from 'react';
import { Edit2, Trash2, ShieldAlert, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ActionMenu, BaseButton } from '@akalin/ui';
import './KampanyaRuleViewPanel.css';

export interface KampanyaRuleViewPanelProps {
    rules: any[];
    onEdit: (rule: any) => void;
    onDelete: (ruleUid: string) => void;
    onAdd: () => void;
    getKuralAlaniAdi: (kuralAlani: number) => string;
    getOperatorAdi: (operator: number) => string;
    getDeger: (rule: any) => string;
    emptyMessage?: string;
    addRuleText?: string;
}

const KampanyaRuleViewPanel: React.FC<KampanyaRuleViewPanelProps> = ({
    rules = [],
    onEdit,
    onDelete,
    onAdd,
    getKuralAlaniAdi,
    getOperatorAdi,
    getDeger,
    emptyMessage,
    addRuleText
}) => {
    const { t } = useTranslation();
    const resolvedEmpty = emptyMessage || t('kampanya_kural_bos_mesaj', { defaultValue: 'Henüz kural eklenmemiş' });
    const resolvedAddText = addRuleText || t('kampanya_yeni_kural_ekle', { defaultValue: 'Yeni Kural Ekle' });

    if (rules.length === 0) {
        return (
            <div className="kampanya-rule-empty">
                <div className="kampanya-rule-empty-icon">
                    <ShieldAlert size={24} />
                </div>
                <div className="text-secondary text-13 font-medium">{resolvedEmpty}</div>
                <BaseButton
                    variant="secondary"
                    className="btn-sm"
                    icon={<Plus size={14} />}
                    onClick={onAdd}
                >
                    {resolvedAddText}
                </BaseButton>
            </div>
        );
    }

    return (
        <div className="kampanya-rule-panel">
            {rules.map((rule) => {
                const kuralAlaniAdi = getKuralAlaniAdi(rule.kuralAlani);
                const operatorAdi = getOperatorAdi(rule.kuralOperatoru);
                const deger = getDeger(rule);
                const slotNo = rule.slotNo && rule.slotNo > 0 ? rule.slotNo : 1;
                const slotEtiketi = rule.slotAdi
                    ? `${t('kampanya_slot', { defaultValue: 'Slot' })} ${slotNo}: ${rule.slotAdi}`
                    : `${t('kampanya_slot', { defaultValue: 'Slot' })} ${slotNo}`;
                const isExclude = rule.kuralOperatoru === 8 || rule.kuralOperatoru === 2;

                return (
                    <div key={rule._uid || rule.id} className="kampanya-rule-card">
                        <div className="kampanya-rule-details">
                            <div className="kampanya-rule-header">
                                <span className="badge-secondary text-12 font-medium">
                                    {slotEtiketi}
                                </span>
                                {rule.grupId && (
                                    <span className="chip-warning text-11 font-medium">
                                        {t('kampanya_veya_dali', { defaultValue: 'VEYA Dalı' })}
                                    </span>
                                )}
                                <span className="kampanya-rule-title">
                                    <span className="text-primary font-semibold">{kuralAlaniAdi}</span>
                                </span>
                                <span className={`${isExclude ? 'chip-danger' : 'chip-primary'} text-12 font-medium`}>
                                    {operatorAdi}
                                </span>
                                {rule.gerekliMiktar && rule.gerekliMiktar > 1 && (
                                    <span className="badge-secondary text-11 font-medium">
                                        {t('kampanya_en_az_adet', { defaultValue: 'Min:' })} {rule.gerekliMiktar}
                                    </span>
                                )}
                            </div>
                            <div className="kampanya-rule-values">
                                <strong className="text-primary font-medium">{t('kampanya_deger', { defaultValue: 'Değer' })}:</strong> {deger}
                            </div>
                        </div>
                        <div>
                            <ActionMenu
                                actions={[
                                    { label: t('auto_duzenle', { defaultValue: 'Düzenle' }), icon: <Edit2 size={16} />, onClick: () => onEdit(rule) },
                                    { label: t('auto_sil', { defaultValue: 'Sil' }), icon: <Trash2 size={16} />, onClick: () => onDelete(rule._uid), danger: true }
                                ]}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default KampanyaRuleViewPanel;
