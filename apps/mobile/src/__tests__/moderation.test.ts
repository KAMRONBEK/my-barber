import { askToBlock, askToReport } from '../lib/moderation';
import { usePopupStore } from '../lib/popup';
import { blockUser, reportContent } from '../lib/api';

jest.mock('../lib/api', () => ({
  reportContent: jest.fn(() => Promise.resolve()),
  blockUser: jest.fn(() => Promise.resolve()),
}));

const press = (index: number) => usePopupStore.getState().card!.buttons[index]!.onPress?.();

describe('reports and blocks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks why, then sends the complaint about that review', () => {
    askToReport('review', 'r1');
    const buttons = usePopupStore.getState().card!.buttons;
    expect(buttons).toHaveLength(4); // three reasons and back
    press(1);
    expect(reportContent).toHaveBeenCalledWith('review', 'r1', 'spam');
  });

  it('blocks only after the person agrees', async () => {
    const onBlocked = jest.fn();
    askToBlock('barber', 'b1', onBlocked);
    press(0); // back
    expect(blockUser).not.toHaveBeenCalled();
    askToBlock('barber', 'b1', onBlocked);
    press(1);
    expect(blockUser).toHaveBeenCalledWith('b1');
    await Promise.resolve();
    await Promise.resolve();
    expect(onBlocked).toHaveBeenCalled();
  });
});
