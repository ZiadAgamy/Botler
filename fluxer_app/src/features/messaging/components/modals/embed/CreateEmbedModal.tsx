// SPDX-License-Identifier: AGPL-3.0-or-later

import * as Modal from '@app/features/app/components/dialogs/Modal';
import {CANCEL_DESCRIPTOR} from '@app/features/i18n/utils/CommonMessageDescriptors';
import styles from '@app/features/messaging/components/modals/embed/CreateEmbedModal.module.css';
import {Button} from '@app/features/ui/button/Button';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import type {RichEmbedRequest} from '@fluxer/schema/src/domains/message/MessageRequestSchemas';
import {msg} from '@lingui/core/macro';
import {useLingui} from '@lingui/react/macro';
import {PlusIcon, TrashIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import {useCallback, useMemo, useState} from 'react';

const CREATE_EMBED_TITLE_DESCRIPTOR = msg({
	message: 'Create an embed',
	comment: 'Title of the dialog for building a message embed.',
});
const SEND_DESCRIPTOR = msg({
	message: 'Send',
	comment: 'Button that sends the message embed that was just built.',
});
const PREVIEW_EMPTY_DESCRIPTOR = msg({
	message: 'Fill in a field to see how the embed will look.',
	comment: 'Placeholder shown in the embed preview while every field is still empty.',
});
const TITLE_FIELD_DESCRIPTOR = msg({
	message: 'Title',
	comment: 'Label for the embed title field.',
});
const DESCRIPTION_FIELD_DESCRIPTOR = msg({
	message: 'Description',
	comment: 'Label for the embed description field.',
});
const URL_FIELD_DESCRIPTOR = msg({
	message: 'Title link',
	comment: 'Label for the URL the embed title links to.',
});
const PRESET_COLORS_DESCRIPTOR = msg({
	message: 'Preset colours',
	comment: 'Accessible group label for the row of ready-made embed colours.',
});
const COLOR_FIELD_DESCRIPTOR = msg({
	message: 'Colour',
	comment: 'Label for the embed sidebar colour field.',
});
const AUTHOR_NAME_FIELD_DESCRIPTOR = msg({
	message: 'Author name',
	comment: 'Label for the embed author name field.',
});
const AUTHOR_ICON_FIELD_DESCRIPTOR = msg({
	message: 'Author icon URL',
	comment: 'Label for the embed author icon URL field.',
});
const FOOTER_TEXT_FIELD_DESCRIPTOR = msg({
	message: 'Footer text',
	comment: 'Label for the embed footer text field.',
});
const FOOTER_ICON_FIELD_DESCRIPTOR = msg({
	message: 'Footer icon URL',
	comment: 'Label for the embed footer icon URL field.',
});
const IMAGE_FIELD_DESCRIPTOR = msg({
	message: 'Image URL',
	comment: 'Label for the large image shown at the bottom of the embed.',
});
const THUMBNAIL_FIELD_DESCRIPTOR = msg({
	message: 'Thumbnail URL',
	comment: 'Label for the small image shown at the top right of the embed.',
});
const FIELDS_HEADING_DESCRIPTOR = msg({
	message: 'Fields',
	comment: 'Heading above the list of extra embed fields.',
});
const ADD_FIELD_DESCRIPTOR = msg({
	message: 'Add field',
	comment: 'Button that adds one more embed field row.',
});
const REMOVE_FIELD_DESCRIPTOR = msg({
	message: 'Remove field',
	comment: 'Accessible label on the button that removes an embed field row.',
});
const INLINE_FIELD_DESCRIPTOR = msg({
	message: 'Inline',
	comment: 'Checkbox that shows the embed field next to the previous one instead of below it.',
});
const FIELD_NAME_DESCRIPTOR = msg({
	message: 'Field name',
	comment: 'Placeholder for the name of one embed field.',
});
const FIELD_VALUE_DESCRIPTOR = msg({
	message: 'Field value',
	comment: 'Placeholder for the value of one embed field.',
});

const DEFAULT_EMBED_COLOR = '#5865f2';
const PRESET_COLORS = ['#5865f2', '#3ba55d', '#faa61a', '#ed4245', '#eb459e', '#9b59b6'];

interface EmbedFieldDraft {
	id: number;
	name: string;
	value: string;
	inline: boolean;
}

interface CreateEmbedModalProps {
	onSubmit: (embed: RichEmbedRequest) => boolean;
}

function parseEmbedColor(input: string): number | undefined {
	const trimmed = input.trim().replace(/^#/u, '');
	if (!/^[0-9a-fA-F]{6}$/u.test(trimmed)) return undefined;
	return Number.parseInt(trimmed, 16);
}

function normalizeColorInput(input: string): string {
	const trimmed = input.trim();
	if (trimmed === '') return '';
	return trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
}

export const CreateEmbedModal = observer(({onSubmit}: CreateEmbedModalProps) => {
	const {i18n} = useLingui();
	const [title, setTitle] = useState('');
	const [description, setDescription] = useState('');
	const [url, setUrl] = useState('');
	const [color, setColor] = useState(DEFAULT_EMBED_COLOR);
	const [authorName, setAuthorName] = useState('');
	const [authorIconUrl, setAuthorIconUrl] = useState('');
	const [footerText, setFooterText] = useState('');
	const [footerIconUrl, setFooterIconUrl] = useState('');
	const [imageUrl, setImageUrl] = useState('');
	const [thumbnailUrl, setThumbnailUrl] = useState('');
	const [fields, setFields] = useState<Array<EmbedFieldDraft>>([]);
	const addField = useCallback(() => {
		setFields((current) => [...current, {id: current.reduce((highest, field) => Math.max(highest, field.id), 0) + 1, name: '', value: '', inline: false}]);
	}, []);
	const removeField = useCallback((id: number) => {
		setFields((current) => current.filter((field) => field.id !== id));
	}, []);
	const updateField = useCallback((id: number, change: Partial<Omit<EmbedFieldDraft, 'id'>>) => {
		setFields((current) => current.map((field) => (field.id === id ? {...field, ...change} : field)));
	}, []);
	const embed = useMemo<RichEmbedRequest>(() => {
		const request: RichEmbedRequest = {};
		const trimmedTitle = title.trim();
		const trimmedDescription = description.trim();
		const trimmedUrl = url.trim();
		const parsedColor = parseEmbedColor(color);
		const trimmedAuthorName = authorName.trim();
		const trimmedAuthorIcon = authorIconUrl.trim();
		const trimmedFooterText = footerText.trim();
		const trimmedFooterIcon = footerIconUrl.trim();
		const trimmedImage = imageUrl.trim();
		const trimmedThumbnail = thumbnailUrl.trim();
		if (trimmedTitle !== '') request.title = trimmedTitle;
		if (trimmedDescription !== '') request.description = trimmedDescription;
		if (trimmedUrl !== '') request.url = trimmedUrl;
		if (parsedColor !== undefined) request.color = parsedColor;
		if (trimmedAuthorName !== '') {
			request.author = trimmedAuthorIcon === '' ? {name: trimmedAuthorName} : {name: trimmedAuthorName, icon_url: trimmedAuthorIcon};
		}
		if (trimmedFooterText !== '') {
			request.footer = trimmedFooterIcon === '' ? {text: trimmedFooterText} : {text: trimmedFooterText, icon_url: trimmedFooterIcon};
		}
		if (trimmedImage !== '') request.image = {url: trimmedImage};
		if (trimmedThumbnail !== '') request.thumbnail = {url: trimmedThumbnail};
		const requestFields = fields
			.map((field) => ({name: field.name.trim(), value: field.value.trim(), inline: field.inline}))
			.filter((field) => field.name !== '' || field.value !== '');
		if (requestFields.length > 0) request.fields = requestFields;
		return request;
	}, [authorIconUrl, authorName, color, description, fields, footerIconUrl, footerText, imageUrl, thumbnailUrl, title, url]);
	const hasAnything = Object.keys(embed).length > 0;
	const handleSubmit = useCallback(() => {
		if (!hasAnything) return;
		if (!onSubmit(embed)) return;
		ModalCommands.pop();
	}, [embed, hasAnything, onSubmit]);
	const previewColor = parseEmbedColor(color);
	const previewAccent = previewColor === undefined ? DEFAULT_EMBED_COLOR : `#${previewColor.toString(16).padStart(6, '0')}`;
	return (
		<Modal.Root size="large" data-flx="messaging.create-embed-modal.modal-root">
			<Modal.Header
				title={i18n._(CREATE_EMBED_TITLE_DESCRIPTOR)}
				data-flx="messaging.create-embed-modal.modal-header"
			/>
			<Modal.Content data-flx="messaging.create-embed-modal.modal-content">
				<div className={styles.layout} data-flx="messaging.create-embed-modal.layout">
					<div className={styles.form} data-flx="messaging.create-embed-modal.form">
						<label className={styles.field} data-flx="messaging.create-embed-modal.field.title">
							<span className={styles.label}>{i18n._(TITLE_FIELD_DESCRIPTOR)}</span>
							<input
								className={styles.input}
								value={title}
								maxLength={256}
								onChange={(event) => setTitle(event.target.value)}
								data-flx="messaging.create-embed-modal.input.title"
							/>
						</label>
						<label className={styles.field} data-flx="messaging.create-embed-modal.field.description">
							<span className={styles.label}>{i18n._(DESCRIPTION_FIELD_DESCRIPTOR)}</span>
							<textarea
								className={styles.textarea}
								value={description}
								maxLength={4096}
								rows={4}
								onChange={(event) => setDescription(event.target.value)}
								data-flx="messaging.create-embed-modal.input.description"
							/>
						</label>
						<div className={styles.row} data-flx="messaging.create-embed-modal.row.link-color">
							<label className={styles.field} data-flx="messaging.create-embed-modal.field.url">
								<span className={styles.label}>{i18n._(URL_FIELD_DESCRIPTOR)}</span>
								<input
									className={styles.input}
									value={url}
									onChange={(event) => setUrl(event.target.value)}
									placeholder="https://"
									data-flx="messaging.create-embed-modal.input.url"
								/>
							</label>
							<div className={styles.field} data-flx="messaging.create-embed-modal.field.color">
								<label className={styles.label} htmlFor="botler-embed-color">
									{i18n._(COLOR_FIELD_DESCRIPTOR)}
								</label>
								<div className={styles.colorRow}>
									<input
										id="botler-embed-color"
										className={styles.colorInput}
										value={color}
										maxLength={7}
										onChange={(event) => setColor(normalizeColorInput(event.target.value))}
										data-flx="messaging.create-embed-modal.input.color"
									/>
									<div
										className={styles.swatches}
										role="group"
										aria-label={i18n._(PRESET_COLORS_DESCRIPTOR)}
										data-flx="messaging.create-embed-modal.swatches"
									>
										{PRESET_COLORS.map((preset) => (
											<button
												key={preset}
												type="button"
												className={styles.swatch}
												style={{backgroundColor: preset}}
												aria-label={preset}
												onClick={() => setColor(preset)}
												data-flx="messaging.create-embed-modal.button.swatch"
											/>
										))}
									</div>
								</div>
							</div>
						</div>
						<div className={styles.row} data-flx="messaging.create-embed-modal.row.author">
							<label className={styles.field} data-flx="messaging.create-embed-modal.field.author-name">
								<span className={styles.label}>{i18n._(AUTHOR_NAME_FIELD_DESCRIPTOR)}</span>
								<input
									className={styles.input}
									value={authorName}
									maxLength={256}
									onChange={(event) => setAuthorName(event.target.value)}
									data-flx="messaging.create-embed-modal.input.author-name"
								/>
							</label>
							<label className={styles.field} data-flx="messaging.create-embed-modal.field.author-icon">
								<span className={styles.label}>{i18n._(AUTHOR_ICON_FIELD_DESCRIPTOR)}</span>
								<input
									className={styles.input}
									value={authorIconUrl}
									onChange={(event) => setAuthorIconUrl(event.target.value)}
									placeholder="https://"
									data-flx="messaging.create-embed-modal.input.author-icon"
								/>
							</label>
						</div>
						<div className={styles.row} data-flx="messaging.create-embed-modal.row.footer">
							<label className={styles.field} data-flx="messaging.create-embed-modal.field.footer-text">
								<span className={styles.label}>{i18n._(FOOTER_TEXT_FIELD_DESCRIPTOR)}</span>
								<input
									className={styles.input}
									value={footerText}
									maxLength={2048}
									onChange={(event) => setFooterText(event.target.value)}
									data-flx="messaging.create-embed-modal.input.footer-text"
								/>
							</label>
							<label className={styles.field} data-flx="messaging.create-embed-modal.field.footer-icon">
								<span className={styles.label}>{i18n._(FOOTER_ICON_FIELD_DESCRIPTOR)}</span>
								<input
									className={styles.input}
									value={footerIconUrl}
									onChange={(event) => setFooterIconUrl(event.target.value)}
									placeholder="https://"
									data-flx="messaging.create-embed-modal.input.footer-icon"
								/>
							</label>
						</div>
						<div className={styles.row} data-flx="messaging.create-embed-modal.row.media">
							<label className={styles.field} data-flx="messaging.create-embed-modal.field.image">
								<span className={styles.label}>{i18n._(IMAGE_FIELD_DESCRIPTOR)}</span>
								<input
									className={styles.input}
									value={imageUrl}
									onChange={(event) => setImageUrl(event.target.value)}
									placeholder="https://"
									data-flx="messaging.create-embed-modal.input.image"
								/>
							</label>
							<label className={styles.field} data-flx="messaging.create-embed-modal.field.thumbnail">
								<span className={styles.label}>{i18n._(THUMBNAIL_FIELD_DESCRIPTOR)}</span>
								<input
									className={styles.input}
									value={thumbnailUrl}
									onChange={(event) => setThumbnailUrl(event.target.value)}
									placeholder="https://"
									data-flx="messaging.create-embed-modal.input.thumbnail"
								/>
							</label>
						</div>
						<div className={styles.fieldsSection} data-flx="messaging.create-embed-modal.fields-section">
							<div className={styles.fieldsHeader}>
								<span className={styles.label}>{i18n._(FIELDS_HEADING_DESCRIPTOR)}</span>
								<Button
									variant="secondary"
									onClick={addField}
									data-flx="messaging.create-embed-modal.button.add-field"
								>
									<PlusIcon weight="bold" aria-hidden data-flx="messaging.create-embed-modal.icon.add-field" />
									{i18n._(ADD_FIELD_DESCRIPTOR)}
								</Button>
							</div>
							{fields.map((field) => (
								<div key={field.id} className={styles.fieldRow} data-flx="messaging.create-embed-modal.field-row">
									<input
										className={styles.input}
										value={field.name}
										maxLength={256}
										placeholder={i18n._(FIELD_NAME_DESCRIPTOR)}
										onChange={(event) => updateField(field.id, {name: event.target.value})}
										data-flx="messaging.create-embed-modal.input.field-name"
									/>
									<input
										className={styles.input}
										value={field.value}
										maxLength={1024}
										placeholder={i18n._(FIELD_VALUE_DESCRIPTOR)}
										onChange={(event) => updateField(field.id, {value: event.target.value})}
										data-flx="messaging.create-embed-modal.input.field-value"
									/>
									<label className={styles.inlineToggle} data-flx="messaging.create-embed-modal.field-row.inline">
										<input
											type="checkbox"
											checked={field.inline}
											onChange={(event) => updateField(field.id, {inline: event.target.checked})}
											data-flx="messaging.create-embed-modal.input.field-inline"
										/>
										<span>{i18n._(INLINE_FIELD_DESCRIPTOR)}</span>
									</label>
									<button
										type="button"
										className={styles.removeButton}
										aria-label={i18n._(REMOVE_FIELD_DESCRIPTOR)}
										onClick={() => removeField(field.id)}
										data-flx="messaging.create-embed-modal.button.remove-field"
									>
										<TrashIcon aria-hidden data-flx="messaging.create-embed-modal.icon.remove-field" />
									</button>
								</div>
							))}
						</div>
					</div>
					<div className={styles.previewColumn} data-flx="messaging.create-embed-modal.preview-column">
						{hasAnything ? (
							<div
								className={styles.embed}
								style={{borderLeftColor: previewAccent}}
								data-flx="messaging.create-embed-modal.preview"
							>
								{embed.author ? (
									<div className={styles.embedAuthor} data-flx="messaging.create-embed-modal.preview.author">
										{embed.author.icon_url ? (
											<img
												className={styles.embedAuthorIcon}
												src={embed.author.icon_url}
												alt=""
												data-flx="messaging.create-embed-modal.preview.author-icon"
											/>
										) : null}
										<span>{embed.author.name}</span>
									</div>
								) : null}
								{embed.title ? (
									<div className={styles.embedTitle} data-flx="messaging.create-embed-modal.preview.title">
										{embed.url ? (
											<a href={embed.url} target="_blank" rel="noreferrer noopener">
												{embed.title}
											</a>
										) : (
											embed.title
										)}
									</div>
								) : null}
								{embed.description ? (
									<div className={styles.embedDescription} data-flx="messaging.create-embed-modal.preview.description">
										{embed.description}
									</div>
								) : null}
								{embed.fields && embed.fields.length > 0 ? (
									<div className={styles.embedFields} data-flx="messaging.create-embed-modal.preview.fields">
										{embed.fields.map((field, index) => (
											<div
												key={`${field.name}-${index}`}
												className={field.inline ? styles.embedFieldInline : styles.embedField}
												data-flx="messaging.create-embed-modal.preview.field"
											>
												<div className={styles.embedFieldName}>{field.name}</div>
												<div className={styles.embedFieldValue}>{field.value}</div>
											</div>
										))}
									</div>
								) : null}
								{embed.image ? (
									<img
										className={styles.embedImage}
										src={embed.image.url}
										alt={embed.image.description ?? ''}
										data-flx="messaging.create-embed-modal.preview.image"
									/>
								) : null}
								{embed.thumbnail ? (
									<img
										className={styles.embedThumbnail}
										src={embed.thumbnail.url}
										alt={embed.thumbnail.description ?? ''}
										data-flx="messaging.create-embed-modal.preview.thumbnail"
									/>
								) : null}
								{embed.footer ? (
									<div className={styles.embedFooter} data-flx="messaging.create-embed-modal.preview.footer">
										{embed.footer.icon_url ? (
											<img
												className={styles.embedFooterIcon}
												src={embed.footer.icon_url}
												alt=""
												data-flx="messaging.create-embed-modal.preview.footer-icon"
											/>
										) : null}
										<span>{embed.footer.text}</span>
									</div>
								) : null}
							</div>
						) : (
							<div className={styles.previewEmpty} data-flx="messaging.create-embed-modal.preview-empty">
								{i18n._(PREVIEW_EMPTY_DESCRIPTOR)}
							</div>
						)}
					</div>
				</div>
			</Modal.Content>
			<Modal.Footer data-flx="messaging.create-embed-modal.modal-footer">
				<Button
					variant="secondary"
					onClick={() => ModalCommands.pop()}
					data-flx="messaging.create-embed-modal.button.cancel"
				>
					{i18n._(CANCEL_DESCRIPTOR)}
				</Button>
				<Button
					variant="primary"
					onClick={handleSubmit}
					disabled={!hasAnything}
					data-flx="messaging.create-embed-modal.button.submit"
				>
					{i18n._(SEND_DESCRIPTOR)}
				</Button>
			</Modal.Footer>
		</Modal.Root>
	);
});
