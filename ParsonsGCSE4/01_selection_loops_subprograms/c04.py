# Password checker
def strongEnough(password):
    hasCapital = False
    hasDigit = False
# start
    for character in password:
        if character.isupper():
            hasCapital = True
        elif character.isdigit():
            hasDigit = True
    return (len(password) >= 8 and hasCapital and hasDigit)
        if character.islower(): #distractor
    return (len(password) >= 8 or hasCapital or hasDigit) #distractor
# end
# Main program
password = input("New password: ")
# start
while not strongEnough(password):
    print("Use 8 or more characters, with a capital letter and a digit")
    password = input("New password: ")
print("Password accepted")
while strongEnough(password): #distractor
# end
