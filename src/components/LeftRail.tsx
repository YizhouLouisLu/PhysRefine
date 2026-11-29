import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit2,
  FileText,
  FolderOpen,
  History,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  GlobalPaperContext,
  MacroInventory,
  ManuscriptSection,
  PaperProject,
  ProviderConfig,
  ProviderId,
  ProviderStatus,
  RuleCategory,
  StyleRule,
  TargetJournal,
} from '../types/audit';
import {
  CONVENTION_PRESETS,
  PROVIDER_MODEL_OPTIONS,
  TARGET_JOURNALS,
} from '../data/presets';
import {
  CATEGORY_LABELS,
  CONVENTION_PRESET_LABELS_ZH,
  DEFAULT_RULE_ZH,
  JOURNAL_NOTES_I18N,
  SECTION_KIND_LABELS,
  UI_TEXT,
  type UiLanguage,
} from '../i18n/translations';

interface LeftRailProps {
  lang: UiLanguage;
  onLanguageChange: (lang: UiLanguage) => void;
  projects: PaperProject[];
  activeProjectId: string;
  snapshotCount: number;
  onSelectProject: (projectId: string) => void;
  onCreateProject: () => void;
  onRenameProject: (projectId: string, nextTitle: string) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenSnapshots: () => void;
  providerConfig: ProviderConfig;
  onProviderConfigChange: (next: ProviderConfig) => void;
  providerStatuses: ProviderStatus[];
  isCheckingProviders: boolean;
  onRefreshProviders: () => void;
  sections: ManuscriptSection[];
  activeSectionId: string | 'full';
  onSelectSection: (sectionId: string | 'full') => void;
  auditedSectionIds: Set<string>;
  globalContext: GlobalPaperContext | null;
  onRunGlobalAudit: () => void;
  targetJournal: TargetJournal;
  onJournalChange: (journal: TargetJournal) => void;
  conventionsNote: string;
  onConventionsChange: (note: string) => void;
  rules: StyleRule[];
  onToggleRule: (id: string) => void;
  onOpenRulesView: () => void;
  inventory: MacroInventory;
  disabled: boolean;
}

const CATEGORIES: RuleCategory[] = [
  'Anti-AI Fluff',
  'Physics Logic',
  'Structure & Flow',
  'LaTeX & Conventions',
];

const PROVIDER_ORDER: ProviderId[] = [
  'gemini-api',
  'deepseek-api',
  'openai-compatible',
  'codex-cli',
  'claude-code',
  'antigravity-cli',
];

const CUSTOM_MODEL_SENTINEL = '__custom__';

interface SidebarGroupProps {
  title: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const SidebarGroup: React.FC<SidebarGroupProps> = ({
  title,
  meta,
  action,
  open,
  onToggle,
  children,
}) => (
  <section className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={onToggle}
        className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#787774] hover:text-[#37352F] transition-colors text-left min-w-0"
      >
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#9B9A97]" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#9B9A97]" />
        )}
        <span className="truncate">{title}</span>
        {meta && <span className="font-mono tabular-nums text-[#9B9A97] font-normal">{meta}</span>}
      </button>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    {open && <div className="pl-1 space-y-2.5">{children}</div>}
  </section>
);

export const LeftRail: React.FC<LeftRailProps> = ({
  lang,
  onLanguageChange,
  projects,
  activeProjectId,
  snapshotCount,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  onOpenSnapshots,
  providerConfig,
  onProviderConfigChange,
  providerStatuses,
  isCheckingProviders,
  onRefreshProviders,
  sections,
  activeSectionId,
  onSelectSection,
  auditedSectionIds,
  globalContext,
  onRunGlobalAudit,
  targetJournal,
  onJournalChange,
  conventionsNote,
  onConventionsChange,
  rules,
  onToggleRule,
  onOpenRulesView,
  inventory,
  disabled,
}) => {
  const t = UI_TEXT[lang].rail;
  const isZh = lang === 'zh';
  const journalMeta = JOURNAL_NOTES_I18N[lang][targetJournal];
  const enabledTotal = rules.filter((r) => r.enabled).length;
  const lockedCount =
    inventory.labels.length +
    inventory.eqrefs.length +
    inventory.refs.length +
    inventory.cites.length;

  const activeProviderStatus = providerStatuses.find(
    (s) => s.id === providerConfig.provider
  );
  const isApiProvider =
    providerConfig.provider === 'gemini-api' ||
    providerConfig.provider === 'deepseek-api' ||
    providerConfig.provider === 'openai-compatible';

  const modelOptions = PROVIDER_MODEL_OPTIONS[providerConfig.provider];
  const defaultOptionValue = modelOptions[0]?.value ?? '';
  const effectiveModelValue =
    providerConfig.modelOverride === '' && defaultOptionValue !== ''
      ? defaultOptionValue
      : providerConfig.modelOverride;
  const isKnownPreset = modelOptions.some((opt) => opt.value === effectiveModelValue);
  const [forceCustomInput, setForceCustomInput] = useState(false);
  const isCustomModelMode = forceCustomInput || !isKnownPreset;

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const [isRenamingProject, setIsRenamingProject] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);

  // Notion-style collapsible sidebar groups (Outline + Model open by default for calm focus)
  const [openGroups, setOpenGroups] = useState({
    outline: true,
    provider: true,
    journal: false,
    rules: false,
    tokens: false,
  });

  const toggleGroup = (key: keyof typeof openGroups) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside className="w-full lg:w-[292px] lg:shrink-0 border-b lg:border-b-0 lg:border-r border-[#EAEAE7] bg-[#F7F7F5] flex flex-col">
      <div className="px-3.5 py-4 space-y-4 flex-1 overflow-y-auto">
        {/* Compact Workspace Top Strip: Multi-Paper Switcher & Language */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#787774]">
              <FolderOpen className="w-3.5 h-3.5 text-[#9B9A97]" />
              {isZh ? '论文项目工作区' : 'Paper Projects'}
            </span>
            <div
              className="inline-flex items-center gap-0.5 p-0.5 bg-[#ECECE9] rounded-[5px]"
              role="group"
              aria-label={t.language}
            >
              <button
                type="button"
                onClick={() => onLanguageChange('zh')}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'zh'
                    ? 'bg-white text-[#37352F] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352F]'
                }`}
              >
                中文
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-2 py-0.5 text-[11px] font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-white text-[#37352F] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352F]'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {isRenamingProject && activeProject ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (renameDraft.trim()) {
                  onRenameProject(activeProject.id, renameDraft.trim());
                }
                setIsRenamingProject(false);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setIsRenamingProject(false);
                  }
                }}
                onBlur={() => {
                  if (renameDraft.trim()) {
                    onRenameProject(activeProject.id, renameDraft.trim());
                  }
                  setIsRenamingProject(false);
                }}
                className="flex-1 min-w-0 rounded-[5px] border border-[#2383E2] bg-white px-2 py-1 text-xs text-[#37352F] focus:outline-none"
              />
            </form>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                <select
                  aria-label={isZh ? '切换论文项目' : 'Switch paper project'}
                  value={activeProjectId}
                  disabled={disabled}
                  onChange={(e) => {
                    setConfirmDeleteProjectId(null);
                    onSelectProject(e.target.value);
                  }}
                  className="flex-1 min-w-0 rounded-[5px] border border-[#E3E3DF] bg-white px-2 py-1.5 text-xs font-medium text-[#37352F] focus:border-[#2383E2] focus:outline-none disabled:opacity-55"
                >
                  {projects.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setConfirmDeleteProjectId(null);
                    onCreateProject();
                  }}
                  title={isZh ? '新建论文项目' : 'New paper project'}
                  className="p-1.5 text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] shrink-0 disabled:opacity-45"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                {activeProject && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setConfirmDeleteProjectId(null);
                      setRenameDraft(activeProject.title);
                      setIsRenamingProject(true);
                    }}
                    title={isZh ? '重命名当前项目' : 'Rename project'}
                    className="p-1.5 text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] shrink-0 disabled:opacity-45"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                )}
                {projects.length > 1 && activeProject && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      setConfirmDeleteProjectId((prev) =>
                        prev === activeProject.id ? null : activeProject.id
                      )
                    }
                    title={isZh ? '删除当前项目' : 'Delete project'}
                    className="p-1.5 text-[#9B9A97] hover:text-[#D44C47] hover:bg-[#FBE4E4]/60 rounded-[5px] shrink-0 disabled:opacity-45"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>

              {confirmDeleteProjectId === activeProject?.id && activeProject && (
                <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-[5px] bg-[#FBE4E4]/65 border border-[#F3D1D1] text-[11px] text-[#7D2622]">
                  <span className="truncate">
                    {isZh ? '确认删除该项目？' : 'Delete this project?'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteProjectId(null)}
                      className="px-1.5 py-0.5 rounded text-[#55534E] hover:bg-white/70"
                    >
                      {isZh ? '取消' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteProjectId(null);
                        onDeleteProject(activeProject.id);
                      }}
                      className="px-1.5 py-0.5 rounded bg-[#D44C47] text-white font-medium hover:bg-[#BE3B36]"
                    >
                      {isZh ? '删除' : 'Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={onOpenSnapshots}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-[5px] text-xs text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] transition-colors disabled:opacity-45"
          >
            <span className="inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#9B9A97]" />
              <span>{isZh ? '版本快照与历史回滚' : 'Version Snapshots & History'}</span>
            </span>
            <span className="font-mono tabular-nums text-[11px] text-[#9B9A97]">
              {snapshotCount}
            </span>
          </button>
        </div>

        <div className="h-px bg-[#EAEAE7]" />

        {/* 1. Paper Outline & Scope (Primary Notion Navigation Tree) */}
        <SidebarGroup
          title={t.outlineTitle}
          meta={`· ${sections.length}`}
          open={openGroups.outline}
          onToggle={() => toggleGroup('outline')}
        >
          <button
            type="button"
            disabled={disabled || sections.length === 0}
            onClick={onRunGlobalAudit}
            className={`w-full px-2.5 py-1.5 text-xs font-medium rounded-[5px] border transition-colors text-center whitespace-nowrap disabled:opacity-45 ${
              globalContext
                ? 'bg-white border-[#E3E3DF] text-[#37352F] hover:bg-[#EFEFED]'
                : 'bg-[#37352F] border-[#37352F] text-white hover:bg-[#24231F]'
            }`}
          >
            {globalContext ? t.rerunGlobalBtn : t.runGlobalBtn}
          </button>

          <p
            className={`text-[11px] leading-relaxed px-0.5 ${
              globalContext ? 'text-[#2B7A50]' : 'text-[#787774]'
            }`}
          >
            {globalContext ? t.globalActiveNote : t.globalNotRunNote}
          </p>

          <div className="space-y-0.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelectSection('full')}
              className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[5px] text-[12.5px] transition-colors ${
                activeSectionId === 'full'
                  ? 'bg-[#EBEBEA] text-[#37352F] font-medium'
                  : 'text-[#55534E] hover:bg-[#EFEFED] hover:text-[#37352F]'
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <FileText className="w-3.5 h-3.5 shrink-0 text-[#9B9A97]" />
                <span className="truncate">{t.fullPaperScope}</span>
              </span>
            </button>

            {sections.length > 1 && (
              <div className="space-y-0.5 pt-0.5">
                {sections.map((sec) => {
                  const active = activeSectionId === sec.id;
                  const audited = auditedSectionIds.has(sec.id);
                  const kindPrefix = SECTION_KIND_LABELS[lang][sec.kind];
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelectSection(sec.id)}
                      className={`w-full flex items-center justify-between gap-2 pl-4 pr-2 py-1.5 rounded-[5px] text-[12.5px] transition-colors text-left ${
                        active
                          ? 'bg-[#EBEBEA] text-[#37352F] font-medium'
                          : 'text-[#55534E] hover:bg-[#EFEFED] hover:text-[#37352F]'
                      }`}
                      title={sec.title}
                    >
                      <span className="truncate flex items-center gap-1.5">
                        <span className="text-[11px] font-mono text-[#9B9A97] shrink-0">
                          {kindPrefix}
                        </span>
                        <span className="truncate">{sec.title}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0 font-mono tabular-nums text-[11px] text-[#9B9A97]">
                        {audited && <Check className="w-3 h-3 text-[#2B7A50]" />}
                        <span>
                          {sec.paragraphCount}
                          {t.parasShort}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </SidebarGroup>

        <div className="h-px bg-[#EAEAE7]" />

        {/* 2. Model API & Local Subscription Backend */}
        <SidebarGroup
          title={t.providerTitle}
          open={openGroups.provider}
          onToggle={() => toggleGroup('provider')}
          action={
            <button
              type="button"
              disabled={isCheckingProviders}
              onClick={onRefreshProviders}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${isCheckingProviders ? 'animate-spin' : ''}`}
              />
              {t.providerRefresh}
            </button>
          }
        >
          <select
            id="provider-select"
            value={providerConfig.provider}
            disabled={disabled}
            onChange={(e) => {
              const nextProvider = e.target.value as ProviderId;
              const nextDefault = PROVIDER_MODEL_OPTIONS[nextProvider][0]?.value ?? '';
              setForceCustomInput(false);
              onProviderConfigChange({
                provider: nextProvider,
                modelOverride: nextDefault,
              });
            }}
            className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#37352F] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 disabled:opacity-55"
          >
            {PROVIDER_ORDER.map((id) => (
              <option key={id} value={id}>
                {t.providers[id]}
              </option>
            ))}
          </select>

          <div className="space-y-1">
            <label
              htmlFor="provider-model-select"
              className="text-[11px] font-medium text-[#787774]"
            >
              {t.providerModelLabel}
            </label>
            <select
              id="provider-model-select"
              value={isCustomModelMode ? CUSTOM_MODEL_SENTINEL : effectiveModelValue}
              disabled={disabled}
              onChange={(e) => {
                const val = e.target.value;
                if (val === CUSTOM_MODEL_SENTINEL) {
                  setForceCustomInput(true);
                  onProviderConfigChange({
                    ...providerConfig,
                    modelOverride: isKnownPreset ? '' : providerConfig.modelOverride,
                  });
                } else {
                  setForceCustomInput(false);
                  onProviderConfigChange({
                    ...providerConfig,
                    modelOverride: val,
                  });
                }
              }}
              className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-2.5 py-1.5 text-xs text-[#37352F] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 disabled:opacity-55"
            >
              {modelOptions.map((opt) => (
                <option key={opt.value || '__default__'} value={opt.value}>
                  {lang === 'zh' ? opt.labelZh : opt.labelEn}
                </option>
              ))}
              <option value={CUSTOM_MODEL_SENTINEL}>{t.providerModelCustomOption}</option>
            </select>

            {isCustomModelMode && (
              <input
                id="provider-model-override"
                type="text"
                value={providerConfig.modelOverride}
                disabled={disabled}
                onChange={(e) =>
                  onProviderConfigChange({
                    ...providerConfig,
                    modelOverride: e.target.value,
                  })
                }
                placeholder={t.providerModelPlaceholder}
                className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-2.5 py-1.5 font-mono text-xs text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 disabled:opacity-55"
              />
            )}
          </div>

          {activeProviderStatus && (
            <div className="text-[11px] leading-relaxed">
              <span
                className={
                  activeProviderStatus.available
                    ? 'text-[#2B7A50] font-medium'
                    : 'text-[#B56A14] font-medium'
                }
              >
                {activeProviderStatus.available
                  ? t.providerAvailable
                  : isApiProvider
                  ? t.providerUnavailableApi
                  : t.providerUnavailable}
              </span>
              {activeProviderStatus.resolvedBinary && (
                <span className="text-[#9B9A97] font-mono">
                  {' '}
                  · {activeProviderStatus.resolvedBinary}
                </span>
              )}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-[#787774]">
            {t.providerSetupSteps[providerConfig.provider]}
          </p>
        </SidebarGroup>

        <div className="h-px bg-[#EAEAE7]" />

        {/* 3. Target Journal & Physics Conventions */}
        <SidebarGroup
          title={`${t.targetJournal} & ${t.conventions}`}
          meta={`· ${journalMeta.short}`}
          open={openGroups.journal}
          onToggle={() => toggleGroup('journal')}
        >
          <select
            id="target-journal-select"
            value={targetJournal}
            disabled={disabled}
            onChange={(e) => onJournalChange(e.target.value as TargetJournal)}
            className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#37352F] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 disabled:opacity-55"
          >
            {TARGET_JOURNALS.map((journal) => (
              <option key={journal} value={journal}>
                {journal}
              </option>
            ))}
          </select>

          <p className="text-[11px] leading-relaxed text-[#787774]">
            <span className="font-medium text-[#55534E]">{journalMeta.citationStyle}</span>
            {lang === 'zh' ? '。' : '. '}
            {journalMeta.proseStandard}
          </p>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="conventions-note"
                className="text-[11px] font-medium text-[#787774]"
              >
                {t.conventions}
              </label>
              <span className="text-[10.5px] text-[#9B9A97]">{t.conventionsHint}</span>
            </div>

            <textarea
              id="conventions-note"
              rows={3}
              value={conventionsNote}
              disabled={disabled}
              onChange={(e) => onConventionsChange(e.target.value)}
              placeholder={t.conventionsPlaceholder}
              className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-2.5 py-1.5 font-mono text-[11.5px] leading-relaxed text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 disabled:opacity-55"
            />

            <div className="space-y-0.5 pt-0.5">
              {CONVENTION_PRESETS.map((preset) => {
                const displayLabel =
                  lang === 'zh'
                    ? CONVENTION_PRESET_LABELS_ZH[preset.label] ?? preset.label
                    : preset.label;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={disabled}
                    onClick={() => onConventionsChange(preset.value)}
                    className="w-full text-left px-2 py-1 rounded-[4px] text-[11.5px] text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] transition-colors truncate disabled:opacity-45"
                    title={preset.value}
                  >
                    {displayLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </SidebarGroup>

        <div className="h-px bg-[#EAEAE7]" />

        {/* 4. Active Style Rules Snapshot (Collapsed by default to keep sidebar calm) */}
        <SidebarGroup
          title={t.activeRules}
          meta={`· ${enabledTotal}/${rules.length}`}
          open={openGroups.rules}
          onToggle={() => toggleGroup('rules')}
          action={
            <button
              type="button"
              onClick={onOpenRulesView}
              className="text-[11px] font-medium text-[#2383E2] hover:underline whitespace-nowrap shrink-0"
            >
              {t.manage}
            </button>
          }
        >
          <div className="space-y-3">
            {CATEGORIES.map((category) => {
              const catRules = rules.filter((r) => r.category === category);
              const catEnabled = catRules.filter((r) => r.enabled).length;
              return (
                <div key={category} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#787774]">
                    <span className="font-medium text-[#55534E]">
                      {CATEGORY_LABELS[lang][category]}
                    </span>
                    <span className="font-mono tabular-nums text-[#9B9A97]">
                      {catEnabled}/{catRules.length}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {catRules.map((rule) => {
                      const localizedLabel =
                        lang === 'zh' && !rule.isCustom
                          ? DEFAULT_RULE_ZH[rule.id]?.label ?? rule.label
                          : rule.label;
                      return (
                        <label
                          key={rule.id}
                          className="flex items-start gap-2 py-0.5 px-1 rounded-[4px] hover:bg-[#EFEFED] cursor-pointer group"
                        >
                          <input
                            type="checkbox"
                            checked={rule.enabled}
                            disabled={disabled}
                            onChange={() => onToggleRule(rule.id)}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-[#D3D3CE] text-[#2383E2] focus:ring-[#2383E2]/30"
                          />
                          <span
                            className={`text-[11.5px] leading-snug transition-colors ${
                              rule.enabled
                                ? 'text-[#55534E] group-hover:text-[#37352F]'
                                : 'text-[#9B9A97] line-through'
                            }`}
                          >
                            {localizedLabel}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </SidebarGroup>

        <div className="h-px bg-[#EAEAE7]" />

        {/* 5. Locked LaTeX Tokens */}
        <SidebarGroup
          title={t.lockedTokens}
          meta={`· ${lockedCount}`}
          open={openGroups.tokens}
          onToggle={() => toggleGroup('tokens')}
        >
          {lockedCount === 0 && inventory.environments.length === 0 ? (
            <p className="text-[11.5px] text-[#787774] leading-relaxed">{t.noTokensYet}</p>
          ) : (
            <div className="space-y-1.5 text-[11.5px] text-[#55534E] font-mono">
              {inventory.labels.length > 0 && (
                <div className="truncate" title={inventory.labels.join(', ')}>
                  <span className="text-[#9B9A97] font-sans">{t.labels}</span>
                  {inventory.labels.join(', ')}
                </div>
              )}
              {inventory.eqrefs.length + inventory.refs.length > 0 && (
                <div
                  className="truncate"
                  title={[...inventory.eqrefs, ...inventory.refs].join(', ')}
                >
                  <span className="text-[#9B9A97] font-sans">{t.crossRefs}</span>
                  {[...inventory.eqrefs, ...inventory.refs].join(', ')}
                </div>
              )}
              {inventory.cites.length > 0 && (
                <div className="truncate" title={inventory.cites.join(', ')}>
                  <span className="text-[#9B9A97] font-sans">{t.citations}</span>
                  {inventory.cites.join(', ')}
                </div>
              )}
              {inventory.customMacros.length > 0 && (
                <div className="truncate" title={inventory.customMacros.join(', ')}>
                  <span className="text-[#9B9A97] font-sans">{t.macros}</span>
                  {inventory.customMacros.join(', ')}
                </div>
              )}
            </div>
          )}
        </SidebarGroup>
      </div>
    </aside>
  );
};
