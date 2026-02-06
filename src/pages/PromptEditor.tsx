import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Text, Card } from 'reshaped';
import { SecretaryBirdIcon } from '../components/SecretaryBirdIcon';
import {
  usePromptSettings,
  DEFAULT_SYSTEM_PROMPT,
  DEFAULT_INCREASE_DETAIL_PROMPT,
  DEFAULT_ATOMISE_PROMPT,
} from '../hooks/usePromptSettings';

type PromptTab = 'generation' | 'increase-detail' | 'atomise';

export function PromptEditor() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    systemPrompt,
    savePrompt,
    resetToDefault,
    isCustom,
    increaseDetailPrompt,
    saveIncreaseDetailPrompt,
    resetIncreaseDetailToDefault,
    isIncreaseDetailCustom,
    atomisePrompt,
    saveAtomisePrompt,
    resetAtomiseToDefault,
    isAtomiseCustom,
  } = usePromptSettings();

  // Get return URL from search params
  const returnTo = searchParams.get('returnTo');
  const returnPage = searchParams.get('page');
  const backUrl = returnTo ? `${returnTo}${returnPage ? `?page=${returnPage}` : ''}` : '/';

  const [activeTab, setActiveTab] = useState<PromptTab>('generation');
  const [editedSystemPrompt, setEditedSystemPrompt] = useState(systemPrompt);
  const [editedIncreaseDetailPrompt, setEditedIncreaseDetailPrompt] = useState(increaseDetailPrompt);
  const [editedAtomisePrompt, setEditedAtomisePrompt] = useState(atomisePrompt);
  const [saved, setSaved] = useState(false);

  // Sync edited prompts when source prompts change (e.g., on reset)
  useEffect(() => {
    setEditedSystemPrompt(systemPrompt);
  }, [systemPrompt]);

  useEffect(() => {
    setEditedIncreaseDetailPrompt(increaseDetailPrompt);
  }, [increaseDetailPrompt]);

  useEffect(() => {
    setEditedAtomisePrompt(atomisePrompt);
  }, [atomisePrompt]);

  // Get current edited prompt based on active tab
  const getCurrentEditedPrompt = () => {
    switch (activeTab) {
      case 'generation':
        return editedSystemPrompt;
      case 'increase-detail':
        return editedIncreaseDetailPrompt;
      case 'atomise':
        return editedAtomisePrompt;
    }
  };

  const getCurrentSourcePrompt = () => {
    switch (activeTab) {
      case 'generation':
        return systemPrompt;
      case 'increase-detail':
        return increaseDetailPrompt;
      case 'atomise':
        return atomisePrompt;
    }
  };

  const getCurrentDefaultPrompt = () => {
    switch (activeTab) {
      case 'generation':
        return DEFAULT_SYSTEM_PROMPT;
      case 'increase-detail':
        return DEFAULT_INCREASE_DETAIL_PROMPT;
      case 'atomise':
        return DEFAULT_ATOMISE_PROMPT;
    }
  };

  const getCurrentIsCustom = () => {
    switch (activeTab) {
      case 'generation':
        return isCustom;
      case 'increase-detail':
        return isIncreaseDetailCustom;
      case 'atomise':
        return isAtomiseCustom;
    }
  };

  const setCurrentEditedPrompt = (value: string) => {
    switch (activeTab) {
      case 'generation':
        setEditedSystemPrompt(value);
        break;
      case 'increase-detail':
        setEditedIncreaseDetailPrompt(value);
        break;
      case 'atomise':
        setEditedAtomisePrompt(value);
        break;
    }
  };

  const hasChanges = getCurrentEditedPrompt() !== getCurrentSourcePrompt();

  const handleSave = () => {
    switch (activeTab) {
      case 'generation':
        savePrompt(editedSystemPrompt);
        break;
      case 'increase-detail':
        saveIncreaseDetailPrompt(editedIncreaseDetailPrompt);
        break;
      case 'atomise':
        saveAtomisePrompt(editedAtomisePrompt);
        break;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    const tabName = activeTab === 'generation' ? 'Flashcard Generation' :
                    activeTab === 'increase-detail' ? 'Increase Detail' : 'Atomise';
    if (window.confirm(`Reset ${tabName} prompt to default? Your custom prompt will be lost.`)) {
      switch (activeTab) {
        case 'generation':
          resetToDefault();
          break;
        case 'increase-detail':
          resetIncreaseDetailToDefault();
          break;
        case 'atomise':
          resetAtomiseToDefault();
          break;
      }
    }
  };

  const currentPrompt = getCurrentEditedPrompt();
  const characterCount = currentPrompt.length;
  const estimatedTokens = Math.round(characterCount / 4);

  const hasAnyCustom = isCustom || isIncreaseDetailCustom || isAtomiseCustom;

  const getTabDescription = () => {
    switch (activeTab) {
      case 'generation':
        return 'Customize the system prompt used when generating flashcards from a page. This prompt instructs Claude on how to create high-quality flashcards from your PDF content.';
      case 'increase-detail':
        return 'Customize the prompt used for the "Increase detail" button. This creates a single child card with more detailed content from the source material.';
      case 'atomise':
        return 'Customize the prompt used for the "Atomise" button. This breaks down a complex flashcard into multiple simpler, more atomic flashcards.';
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SecretaryBirdIcon size={32} />
          <h1 className="text-lg font-semibold text-gray-800">Secretary Bird</h1>
          <span className="text-gray-400 mx-2">/</span>
          <span className="text-gray-600">Prompt Settings</span>
        </div>
        <div className="flex items-center gap-3">
          {hasAnyCustom && (
            <span className="text-xs px-2 py-1 bg-purple-100 text-purple-700 rounded">
              Custom Prompts
            </span>
          )}
          <Button
            size="small"
            variant="outline"
            onClick={() => navigate(backUrl)}
          >
            Back to App
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden p-6">
        <div className="max-w-5xl mx-auto h-full flex flex-col gap-4">
          {/* Tabs */}
          <div className="flex gap-1 bg-gray-200 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('generation')}
              className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'generation'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Flashcard Generation
              {isCustom && <span className="ml-2 w-2 h-2 bg-purple-500 rounded-full inline-block" />}
            </button>
            <button
              onClick={() => setActiveTab('increase-detail')}
              className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'increase-detail'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Increase Detail
              {isIncreaseDetailCustom && <span className="ml-2 w-2 h-2 bg-purple-500 rounded-full inline-block" />}
            </button>
            <button
              onClick={() => setActiveTab('atomise')}
              className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'atomise'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Atomise
              {isAtomiseCustom && <span className="ml-2 w-2 h-2 bg-purple-500 rounded-full inline-block" />}
            </button>
          </div>

          {/* Info Card */}
          <Card padding={4}>
            <div className="flex items-start gap-4">
              <div className="flex-1">
                <Text variant="body-1" weight="medium">
                  {activeTab === 'generation' ? 'Flashcard Generation Prompt' :
                   activeTab === 'increase-detail' ? 'Increase Detail Prompt' : 'Atomise Prompt'}
                </Text>
                <Text variant="body-2" color="neutral-faded" className="mt-1">
                  {getTabDescription()}
                </Text>
              </div>
              <div className="text-right text-sm text-gray-500">
                <div>{characterCount.toLocaleString()} characters</div>
                <div>~{estimatedTokens.toLocaleString()} tokens</div>
              </div>
            </div>
          </Card>

          {/* Editor */}
          <div className="flex-1 flex flex-col min-h-0">
            <textarea
              value={currentPrompt}
              onChange={(e) => setCurrentEditedPrompt(e.target.value)}
              className="flex-1 w-full p-4 font-mono text-sm border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              placeholder="Enter your system prompt..."
              spellCheck={false}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                color="primary"
                onClick={handleSave}
                disabled={!hasChanges}
              >
                {saved ? 'Saved!' : 'Save Changes'}
              </Button>
              <Button
                variant="outline"
                onClick={() => setCurrentEditedPrompt(getCurrentSourcePrompt())}
                disabled={!hasChanges}
              >
                Discard Changes
              </Button>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                onClick={() => setCurrentEditedPrompt(getCurrentDefaultPrompt())}
                disabled={currentPrompt === getCurrentDefaultPrompt()}
              >
                View Default
              </Button>
              <Button
                variant="outline"
                color="critical"
                onClick={handleReset}
                disabled={!getCurrentIsCustom()}
              >
                Reset to Default
              </Button>
            </div>
          </div>

          {/* Tips */}
          <Card padding={4}>
            <Text variant="caption-1" weight="medium" color="neutral-faded">
              Tips for customizing the prompt:
            </Text>
            <ul className="mt-2 text-sm text-gray-600 list-disc list-inside space-y-1">
              <li>Keep the JSON output format instructions to ensure proper parsing</li>
              {activeTab === 'generation' && (
                <li>Adjust the "3-8 flashcards per page" guideline to your preference</li>
              )}
              <li>Add domain-specific instructions for your subject matter</li>
              <li>Include examples of the card types you want to see</li>
              <li>Changes are saved to your browser and persist across sessions</li>
            </ul>
          </Card>
        </div>
      </main>
    </div>
  );
}
