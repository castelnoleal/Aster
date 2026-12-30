"""Regression tests for the Hermes v98 credential scan."""
import struct
import unittest

from scan_bundle import HERMES_MAGIC, SECRETS, contains_hermes_hf_token


def fixture(strings):
    storage = b''
    entries = []
    for value, utf16 in strings:
        raw = value.encode('utf-16-le' if utf16 else 'ascii')
        entries.append((len(value) << 24) | (len(storage) << 1) | int(utf16))
        storage += raw
    header = bytearray(128)
    header[:8] = HERMES_MAGIC
    struct.pack_into('<I', header, 8, 98)
    struct.pack_into('<8I', header, 32, 128 + 4 * len(entries) + len(storage),
                     0, 0, 0, 0, len(entries), 0, len(storage))
    return bytes(header) + struct.pack('<' + 'I' * len(entries), *entries) + storage


class HermesCredentialTest(unittest.TestCase):
    def test_storage_boundary(self):
        self.assertFalse(contains_hermes_hf_token(
            fixture([('hf_repo', False), ('A' * 31, False)]),
            SECRETS['Hugging Face token']))

    def test_real_token_shape(self):
        for utf16 in (False, True):
            with self.subTest(utf16=utf16):
                self.assertTrue(contains_hermes_hf_token(
                    fixture([('hf_' + 'A' * 31, utf16)]),
                    SECRETS['Hugging Face token']))

    def test_unknown_format_fails_closed(self):
        self.assertTrue(contains_hermes_hf_token(
            b'unknown', SECRETS['Hugging Face token']))

    def test_invalid_table_fails_closed(self):
        malformed = bytearray(fixture([('safe', False)]))
        struct.pack_into('<I', malformed, 128, 0x4000000 | (0x7fffff << 1))
        self.assertTrue(contains_hermes_hf_token(
            bytes(malformed), SECRETS['Hugging Face token']))


if __name__ == '__main__':
    unittest.main()
