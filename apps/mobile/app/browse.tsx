// The barber list for someone without an account: the same screen as the search tab.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BackButton } from '../src/atoms/BackButton';
import { AuthTopBar } from '../src/molecules/AuthTopBar';
import SearchScreen from './(tabs)/search';

export default function BrowseScreen() {
  return (
    <View style={styles.fill}>
      <SearchScreen
        header={
          <AuthTopBar>
            <BackButton />
          </AuthTopBar>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
