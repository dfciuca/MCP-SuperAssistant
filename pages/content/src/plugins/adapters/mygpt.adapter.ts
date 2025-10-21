/**
 * MyGPT Adapter
 * 
 * Specialized adapter for MyGPT AI platform
 * Provides text insertion, form submission, and file attachment capabilities
 */

import { BaseAdapterPlugin } from './base.adapter';
import type { AdapterCapability } from '../plugin-types';

export class MyGPTAdapter extends BaseAdapterPlugin {
  readonly name = 'MyGPT';
  readonly version = '1.0.0';
  readonly hostnames = ['mygpt.com', 'www.mygpt.com', 'chat.mygpt.com'];
  readonly capabilities: AdapterCapability[] = [
    'text-insertion',
    'form-submission',
    'file-attachment',
    'dom-manipulation'
  ];

  /**
   * Find the chat input element on MyGPT
   */
  private findChatInput(): HTMLElement | null {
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
        this.context.logger.info(`Found MyGPT chat input using selector: ${selector}`);
        return element as HTMLElement;
      }
    }

    this.context.logger.warn('Could not find MyGPT chat input element');
    return null;
  }

  /**
   * Insert text into the MyGPT chat input
   */
  async insertText(text: string): Promise<boolean> {
    try {
      const chatInput = this.findChatInput();

      if (!chatInput) {
        this.context.logger.warn('Chat input not found');
        return false;
      }

      // Handle textarea elements
      if (chatInput.tagName === 'TEXTAREA') {
        const textarea = chatInput as HTMLTextAreaElement;
        const currentText = textarea.value;
        const formattedText = currentText ? `${currentText}\n\n${text}` : text;
        textarea.value = formattedText;

        // Position cursor at the end
        textarea.selectionStart = textarea.selectionEnd = textarea.value.length;

        // Trigger input eventconst inputEvent = new InputEvent('input', { bubbles: true });
        textarea.dispatchEvent(inputEvent);

        // Focus the textarea
        textarea.focus();

        this.context.logger.info('Text inserted into textarea successfully');
        return true;
      }
      
      // Handle contenteditable elements
      else if (chatInput.getAttribute('contenteditable') === 'true') {
        // Focus the element and move cursor to the end
        chatInput.focus();

        // Get current content
        const currentText = chatInput.textContent || '';

        // If there's existing content, add newlines before the new text
        if (currentText && currentText.trim() !== '') {
          // Move cursor to the end
          const selection = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(chatInput);
          range.collapse(false);
          selection?.removeAllRanges();
          selection?.addRange(range);

          // Insert two newlines before the text
          document.execCommand('insertText', false, '\n\n');
        }

        // Insert the text
        document.execCommand('insertText', false, text);// Trigger input event
        const inputEvent = new InputEvent('input', { bubbles: true });
        chatInput.dispatchEvent(inputEvent);

        this.context.logger.info('Text inserted into contenteditable successfully');
        return true;
      }

      // Fallback for other element types
      this.context.logger.warn('Unsupported input element type');
      return false;
    } catch (error) {
      this.context.logger.error('Error inserting text:', error);
      return false;
    }
  }

  /**
   * Submit the chat form
   */
  async submitForm(): Promise<boolean> {
    try {
      const chatInput = this.findChatInput();
      if (!chatInput) {
        this.context.logger.warn('Chat input not found for submission');
        return false;
      }

      // Try to find submit button with various selectors
      const submitButton = 
        document.querySelector('button[aria-label*="Send"]') ||
        document.querySelector('button[aria-label*="Submit"]') ||document.querySelector('button[type="submit"]') ||
        chatInput.closest('form')?.querySelector('button[type="submit"]') ||
        chatInput.parentElement?.querySelector('button') ||
        document.querySelector('button.submit-button') ||
        document.querySelector('button.send-button');

      if (submitButton) {
        const button = submitButton as HTMLButtonElement;
        
        // Check if button is enabled
        if (!button.disabled && button.getAttribute('aria-disabled') !== 'true') {
          this.context.logger.info('Clicking submit button');
          button.click();
          return true;
        }
        
        this.context.logger.warn('Submit button is disabled');
      }

      // Fallback: simulate Enter key press
      this.context.logger.info('Falling back to Enter key simulation');
      chatInput.focus();

      const keydownEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true,
        composed: true
      });chatInput.dispatchEvent(keydownEvent);

      // Also try form submission
      const form = chatInput.closest('form');
      if (form) {
        this.context.logger.info('Submitting form element');
        const submitEvent = new SubmitEvent('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(submitEvent);
      }

      return true;
    } catch (error) {
      this.context.logger.error('Error submitting form:', error);
      return false;
    }
  }

  /**
   * Attach a file to the chat input
   */
  async attachFile(file: File): Promise<boolean> {
    try {
      // Try to find file input element
      const fileInput = 
        document.querySelector('input[type="file"]') ||
        document.querySelector('input[accept*="image"]') ||
        document.querySelector('input[accept*=".pdf"]');

      if (fileInput) {
        const input = fileInput as HTMLInputElement;
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);input.files = dataTransfer.files;

        // Trigger change event
        const changeEvent = new Event('change', { bubbles: true });
        input.dispatchEvent(changeEvent);

        this.context.logger.info(`File ${file.name} attached successfully`);
        return true;
      }

      // Fallback: try drag and drop simulation
      const chatInput = this.findChatInput();
      if (chatInput) {
        this.context.logger.info('Falling back to drag-drop simulation');
        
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
        chatInput.dispatchEvent(dragOverEvent);chatInput.dispatchEvent(dropEvent);

        this.context.logger.info(`File ${file.name} attached via drag-drop`);
        return true;
      }

      this.context.logger.warn('No file input or chat input found for file attachment');
      return false;
    } catch (error) {
      this.context.logger.error('Error attaching file:', error);
      return false;
    }
  }

  /**
   * Initialize the adapter
   */
  protected async initializePlugin(): Promise<void> {
    this.context.logger.info('Initializing MyGPT adapter...');
    
    // Add any platform-specific initialization here
    // For example, observe DOM changes, set up event listeners, etc.
  }

  /**
   * Activate the adapter
   */
  protected async activatePlugin(): Promise<void> {
    this.context.logger.info('Activating MyGPT adapter...');
    
    // Add event listeners or other activation logic
    this.setupEventListeners();
  }

  /**
   * Deactivate the adapter*/
  protected async deactivatePlugin(): Promise<void> {
    this.context.logger.info('Deactivating MyGPT adapter...');
    
    // Remove event listeners
    this.removeEventListeners();
  }

  /**
   * Clean up the adapter
   */
  protected async cleanupPlugin(): Promise<void> {
    this.context.logger.info('Cleaning up MyGPT adapter...');
    
    // Final cleanup
  }

  /**
   * Set up event listeners
   */
  private setupEventListeners(): void {
    // Add any custom event listeners here
    // For example, listen for URL changes, form submissions, etc.
  }

  /**
   * Remove event listeners
   */
  private removeEventListeners(): void {
    // Remove event listeners added in setupEventListeners
  }

  /**
   * Check if the current page is supported
   */
  isSupported(): boolean {
    return this.findChatInput() !== null;
  }
}