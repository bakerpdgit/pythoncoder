# Caesar cipher
message = input("Message: ").upper()
shift = int(input("Shift: "))
encrypted = ""
# start
for letter in message:
    if letter.isalpha():
        position = ord(letter) - ord("A")
        position = (position + shift) % 26
        encrypted = encrypted + chr(position + ord("A"))
    else:
        encrypted = encrypted + letter
    position = position + shift % 26 #distractor
        encrypted = encrypted + chr(position) #distractor
# end
print(encrypted)
