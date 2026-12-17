phrase = input("Enter a phrase: ")
acronym = ""
# start
words = phrase.split(" ")
for word in words:
    acronym = acronym + word[0].upper()
print(acronym)
    acronym = word[0].upper() #distractor
# end
