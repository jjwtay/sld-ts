import { XmlDataError } from "@xmlez/adapter";

/**
 * Is thrown for a document that is not SLD 1.0.0 or 1.1.0, or for `parseSe` not SE 1.1.0, such as the
 * error of a server. It is an `XmlDataError` of `@xmlez/adapter`.
 */
export class NotSldError extends XmlDataError {
  override readonly name = "NotSldError";

  /**
   * @param tagName - The root element of the document.
   * @param message - What it is instead.
   */
  constructor(tagName: string, message: string) {
    super(`/${tagName}`, message);
  }
}
