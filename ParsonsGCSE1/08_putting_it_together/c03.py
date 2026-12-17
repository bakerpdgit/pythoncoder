password = input("Choose a password: ")
hasDigit = False
hasCapital = False
# start
for character in password:
    if character.isdigit():
        hasDigit = True
    elif character.isupper():
        hasCapital = True
# end
# start
if len(password) >= 8 and hasDigit and hasCapital:
    print("Strong password")
else:
    print("Weak password")
if len(password) > 8 and hasDigit and hasCapital: #distractor
# end
