// The consent line is one translated sentence with the two documents as links.

import React from 'react';
import { Linking } from 'react-native';
import { act, fireEvent } from '@testing-library/react-native';
import i18n from '../../lib/i18n';
import { renderWithProviders } from '../../../tests/render-utils';
import { ConsentNote } from '../../molecules/ConsentNote';
import { PRIVACY_URL, TERMS_URL } from '../../lib/links';

describe('ConsentNote', () => {
  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage('uz');
    });
  });

  it('reads as one Russian sentence with the documents in the right case', async () => {
    await act(async () => {
      await i18n.changeLanguage('ru');
    });
    const { getByTestId, getByText } = renderWithProviders(<ConsentNote />);
    expect(getByTestId('consent-note')).toHaveTextContent(
      'Нажимая кнопку, вы принимаете Условия использования и Политику конфиденциальности.',
    );
    expect(getByText('Политику конфиденциальности')).toBeTruthy();
  });

  it('puts the Uzbek verb at the end', () => {
    const { getByTestId } = renderWithProviders(<ConsentNote />);
    expect(getByTestId('consent-note')).toHaveTextContent(
      'Tugmani bosib, siz Foydalanish shartlari va Maxfiylik siyosatiga rozilik bildirasiz.',
    );
  });

  it('opens each document from its link', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByText } = renderWithProviders(<ConsentNote />);
    fireEvent.press(getByText('Foydalanish shartlari'));
    fireEvent.press(getByText('Maxfiylik siyosati'));
    expect(open).toHaveBeenCalledWith(TERMS_URL);
    expect(open).toHaveBeenCalledWith(PRIVACY_URL);
    open.mockRestore();
  });
});
