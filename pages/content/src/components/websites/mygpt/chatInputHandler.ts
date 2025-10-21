/**
 * Chat Input Handler for MyGPT
 *
 * Utility functions for interacting with the MyGPT chat input area
 */

import { logMessage } from '@src/utils/helpers';

/**
 * Find the MyGPT chat input element
 * @returns The chat input element or null if not found
 */
export const findChatInputElement = (): HTMLElement | null => {
  // Try multiple common selectors for chat interfaces
  const selectors = [
    'textarea[placeholder*="Message"]',
    'textarea[placeholder*="Ask"]',
    'textarea[placeholder*="Type"]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea[name="message"]',
    'textarea.chat-input',
    '#chat-input'
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      logMessage(`Found MyGPT chat input using selector: ${selector}`);
      return element as HTMLElement;
    }
  }

  logMessage('Could not find MyGPT chat input element');
  return null;
};/**
 * Wrap content in tool_output tags
 * @param content The content to wrap
 * @returns The wrapped content
 */
export const wrapInToolOutput = (content: string): string => {
  return `<tool_output>\n${content}\n</tool_output>`;
};

/**
 * Format an object as a JSON string
 * @param data The data to format
 * @returns Formatted JSON string
 */
export const formatAsJson = (data: any): string => {
  return JSON.stringify(data, null, 2);
};

/**
 * Insert text into the MyGPT chat input
 * @param text The text to insert
 * @returns True if successful, false otherwise
 */
export const insertTextToChatInput = (text: string): boolean => {
  try {
    const chatInput = findChatInputElement();

    if (!chatInput) {
      logMessage('Could not find MyGPT chat input');
      console.error('Could not find MyGPT chat input element');
      return false;
    }// Handle textarea elements
    if (chatInput.tagName === 'TEXTAREA') {
      const textarea = chatInput as HTMLTextAreaElement;
      const currentText = textarea.value;
      const formattedText = currentText ? `${currentText}\n\n${text}` : text;
      textarea.value = formattedText;

      // Position cursor at the end
      textarea.selectionStart = textarea.selectionEnd = textarea.value.length;

      // Trigger input event
      const inputEvent = new InputEvent('input', { bubbles: true });
      textarea.dispatchEvent(inputEvent);

      // Focus the textarea
      textarea.focus();

      logMessage('Appended text to MyGPT textarea');
      return true;
    }
    // Handle contenteditable elements
    else if (chatInput.getAttribute('contenteditable') === 'true') {
      chatInput.focus();

      const currentText = chatInput.textContent || '';

      if (currentText && currentText.trim() !== '') {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(chatInput);
        range.collapse(false);
        selection?.removeAllRanges();selection?.addRange(range);

        document.execCommand('insertText', false, '\n\n');
      }

      document.execCommand('insertText', false, text);

      const inputEvent = new InputEvent('input', { bubbles: true });
      chatInput.dispatchEvent(inputEvent);

      logMessage('Appended text to MyGPT contenteditable');
      return true;
    }

    logMessage('Unsupported input element type');
    return false;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logMessage(`Error inserting text to MyGPT input: ${errorMessage}`);
    console.error('Error inserting text to MyGPT input:', error);
    return false;
  }
};

/**
 * Insert tool result into the chat input
 * @param result The tool result to insert
 * @returns True if successful, false otherwise
 */
export const insertToolResultToChatInput = (result: any): boolean => {
  try {
    if (typeof result !== 'string') {
      result = JSON.stringify(result, null, 2);logMessage('Converted tool result to string format');
    }
    return insertTextToChatInput(result);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logMessage(`Error formatting tool result: ${errorMessage}`);
    console.error('Error formatting tool result:', error);
    return false;
  }
};

/**
 * Attach a file to the MyGPT input
 * @param file The file to attach
 * @returns Promise that resolves to true if successful
 */
export const attachFileToChatInput = async (file: File): Promise<boolean> => {
  try {
    // Try to find file input element
    const fileInput = 
      document.querySelector('input[type="file"]') ||
      document.querySelector('input[accept*="image"]') ||
      document.querySelector('input[accept*=".pdf"]');

    if (fileInput) {
      logMessage('Found MyGPT file input element');

      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      (fileInput as HTMLInputElement).files = dataTransfer.files;

      const changeEvent = new Event('change', { bubbles: true });
      fileInput.dispatchEvent(changeEvent);logMessage(`Attached file ${file.name} to MyGPT input via file input`);
      return true;
    }

    // Fallback: try drag and drop simulation
    logMessage('No file input found, falling back to drag and drop simulation');
    const chatInput = findChatInputElement();

    if (!chatInput) {
      logMessage('Could not find MyGPT input for file attachment');
      return false;
    }

    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);

    const dragOverEvent = new DragEvent('dragover', {
      bubbles: true,
      cancelable: true,
      dataTransfer: dataTransfer,
    });

    const dropEvent = new DragEvent('drop', {
      bubbles: true,
      cancelable: true,
      dataTransfer: dataTransfer,
    });

    chatInput.addEventListener('dragover', e => e.preventDefault(), { once: true });
    chatInput.dispatchEvent(dragOverEvent);
    chatInput.dispatchEvent(dropEvent);

    logMessage(`Attached file ${file.name} to MyGPT input via drag and drop`);return true;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logMessage(`Error attaching file to MyGPT input: ${errorMessage}`);
    console.error('Error attaching file to MyGPT input:', error);
    return false;
  }
};

/**
 * Submit the current chat input
 * @returns True if submission was successful, false otherwise
 */
export const submitChatInput = async (maxWaitTime = 5000): Promise<boolean> => {
  try {
    const chatInput = findChatInputElement();
    if (!chatInput) {
      logMessage('Could not find chat input to submit');
      return false;
    }

    const findSubmitButton = (): HTMLButtonElement | null => {
      return (
        document.querySelector('button[aria-label*="Send"]') ||
        document.querySelector('button[aria-label*="Submit"]') ||
        document.querySelector('button[type="submit"]') ||
        chatInput.parentElement?.querySelector('button') ||
        document.querySelector('button.submit-button')
      ) as HTMLButtonElement | null;
    };

    const isDisabled = (btn: HTMLButtonElement) =>
      btn.disabled ||btn.getAttribute('disabled') !== null ||
      btn.getAttribute('aria-disabled') === 'true' ||
      btn.classList.contains('disabled');

    let button = findSubmitButton();
    if (button) {
      logMessage(`Found submit button`);
      const start = Date.now();
      while (isDisabled(button) && Date.now() - start < maxWaitTime) {
        await new Promise(res => setTimeout(res, 300));
        button = findSubmitButton()!;
      }
      if (!isDisabled(button)) {
        logMessage('Clicking submit button');
        button.click();
        return true;
      }
      logMessage('Submit button remained disabled, falling back to Enter key');
    }

    // Fallback: simulate Enter key
    chatInput.focus();
    ['keydown', 'keypress', 'keyup'].forEach(type => {
      chatInput.dispatchEvent(
        new KeyboardEvent(type, {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
        }),
      );
    });// Form submission fallback
    const form = chatInput.closest<HTMLFormElement>('form');
    if (form) {
      logMessage('Submitting form as fallback');
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    }

    return true;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logMessage(`Error submitting chat input: ${errorMessage}`);
    console.error('Error submitting chat input:', error);
    return false;
  }
};